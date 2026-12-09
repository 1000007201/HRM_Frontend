import { useCallback, useEffect, useRef, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Image,
  Plus,
  Upload,
  Wallet,
  X,
} from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { FormInput } from '../../components/ui/FormInput'
import { FormSelect } from '../../components/ui/FormSelect'
import { Modal } from '../../components/ui/Modal'
import { LoadingState, Spinner } from '../../components/ui/Spinner'
import { ResponsiveTable } from '../../components/ui/ResponsiveTable'
import { errorMessage } from '../../lib/apiClient'
import { useMyEmployee } from '../../features/employees/hooks'
import { uploadExpenseAttachment } from '../../features/expenses/api'
import {
  useApprovers,
  useCancelExpenseRequest,
  useCreateExpenseRequest,
  useCurrencies,
  useCurrencyRate,
  useExpenseTypes,
  useMyExpenses,
} from '../../features/expenses/hooks'
import { formatExpenseDate, formatInr, formatMoney } from '../../features/expenses/display'
import { ExpenseStatusBadge } from '../../features/expenses/StatusBadge'
import { raiseExpenseFormSchema, todayIsoDate, type RaiseExpenseFormValues } from '../../features/expenses/validation'
import type { ExpenseRequest, ExpenseStatus } from '../../features/expenses/types'

// ---- helpers ----

const ALLOWED_BILL_TYPES = ['application/pdf', 'image/jpeg', 'image/png']
const MAX_BILL_SIZE = 5 * 1024 * 1024

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timeout = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(timeout)
  }, [value, delayMs])
  return debounced
}

interface Summary {
  pendingCount: number
  pendingAmount: number
  approvedCount: number
  approvedAmount: number
  paidThisMonthCount: number
  paidThisMonthAmount: number
}

function computeSummary(expenses: ExpenseRequest[]): Summary {
  const thisMonth = todayIsoDate().slice(0, 7)
  const summary: Summary = {
    pendingCount: 0, pendingAmount: 0,
    approvedCount: 0, approvedAmount: 0,
    paidThisMonthCount: 0, paidThisMonthAmount: 0,
  }
  for (const expense of expenses) {
    const inr = Number(expense.amountInInr)
    if (expense.status === 'PENDING_MANAGER' || expense.status === 'PENDING_ADMIN') {
      summary.pendingCount++
      summary.pendingAmount += inr
    } else if (expense.status === 'APPROVED') {
      summary.approvedCount++
      summary.approvedAmount += inr
    } else if (expense.status === 'PAYMENT_INITIATED' && expense.paymentInitiatedAt?.startsWith(thisMonth)) {
      summary.paidThisMonthCount++
      summary.paidThisMonthAmount += inr
    }
  }
  return summary
}

const FILTER_OPTIONS: { value: ExpenseStatus | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'PENDING_MANAGER', label: 'Pending manager' },
  { value: 'PENDING_ADMIN', label: 'Pending admin' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'PAYMENT_INITIATED', label: 'Paid' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

// ---- Summary cards ----

function SummaryCards({ summary }: { summary: Summary }) {
  const cards = [
    { label: 'Pending', count: summary.pendingCount, amount: summary.pendingAmount, color: 'text-warning' },
    { label: 'Approved', count: summary.approvedCount, amount: summary.approvedAmount, color: 'text-success' },
    { label: 'Paid this month', count: summary.paidThisMonthCount, amount: summary.paidThisMonthAmount, color: 'text-primary' },
  ]
  return (
    <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
      {cards.map((card) => (
        <div key={card.label} className="rounded-xl border border-border bg-panel p-4">
          <p className="text-xs text-muted">{card.label}</p>
          <p className={`mt-1 text-xl font-bold ${card.color}`}>{formatInr(card.amount)}</p>
          <p className="mt-0.5 text-xs text-muted">
            {card.count} {card.count === 1 ? 'request' : 'requests'}
          </p>
        </div>
      ))}
    </div>
  )
}

// ---- Bill drop zone ----

interface BillFile {
  file: File
  preview: string | null
  error: string | null
}

function validateBill(file: File): string | null {
  if (!ALLOWED_BILL_TYPES.includes(file.type)) return 'Only PDF, JPG, PNG allowed'
  if (file.size > MAX_BILL_SIZE) return `Max size 5 MB (this file is ${formatFileSize(file.size)})`
  return null
}

function BillDropZone({ bills, onChange }: { bills: BillFile[]; onChange: (bills: BillFile[]) => void }) {
  const [isDragOver, setIsDragOver] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  function addFiles(files: FileList | File[]) {
    const newBills: BillFile[] = Array.from(files).map((file) => ({
      file,
      preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
      error: validateBill(file),
    }))
    onChange([...bills, ...newBills])
  }

  function handleDrop(event: React.DragEvent) {
    event.preventDefault()
    setIsDragOver(false)
    if (event.dataTransfer.files.length > 0) addFiles(event.dataTransfer.files)
  }

  function removeBill(index: number) {
    const removed = bills[index]
    if (removed.preview) URL.revokeObjectURL(removed.preview)
    onChange(bills.filter((_, i) => i !== index))
  }

  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-ink-2">Bills (optional)</p>
      <div
        onDragOver={(event) => { event.preventDefault(); setIsDragOver(true) }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border-2 border-dashed px-4 py-6 text-center transition-colors ${
          isDragOver ? 'border-primary/40 bg-accent/5' : 'border-border hover:border-primary/20 hover:bg-row-hover'
        }`}
      >
        <Upload className="h-5 w-5 text-muted" />
        <p className="text-sm text-ink-2">Drop bills here or <span className="font-medium text-primary">browse</span></p>
        <p className="text-xs text-muted">PDF, JPG, PNG &middot; max 5 MB each</p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ALLOWED_BILL_TYPES.join(',')}
          className="hidden"
          onChange={(event) => {
            if (event.target.files) addFiles(event.target.files)
            event.target.value = ''
          }}
        />
      </div>

      {bills.length > 0 && (
        <ul className="mt-3 space-y-2">
          {bills.map((bill, index) => (
            <li
              key={`${bill.file.name}-${index}`}
              className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${
                bill.error ? 'border-error/30 bg-error-bg/30' : 'border-border bg-panel'
              }`}
            >
              {bill.preview ? (
                <img src={bill.preview} alt="" className="h-10 w-10 shrink-0 rounded object-cover" />
              ) : (
                <FileText className="h-5 w-5 shrink-0 text-muted" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-ink">{bill.file.name}</p>
                <p className={`text-xs ${bill.error ? 'text-error' : 'text-muted'}`}>
                  {bill.error ?? formatFileSize(bill.file.size)}
                </p>
              </div>
              <button
                type="button"
                onClick={(event) => { event.stopPropagation(); removeBill(index) }}
                className="shrink-0 rounded p-1 text-muted hover:bg-row-hover hover:text-ink-2"
                aria-label={`Remove ${bill.file.name}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ---- Drawer ----

function RaiseExpenseDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data: expenseTypesData, isPending: isTypesPending } = useExpenseTypes()
  const { data: currenciesData, isPending: isCurrsPending } = useCurrencies()
  const { data: approversData, isPending: isApprsPending } = useApprovers()
  const { data: myEmployeeData } = useMyEmployee()
  const createExpenseRequest = useCreateExpenseRequest()

  const [serverError, setServerError] = useState('')
  const [bills, setBills] = useState<BillFile[]>([])
  const [uploadProgress, setUploadProgress] = useState<string | null>(null)
  const [savedExpenses, setSavedExpenses] = useState<{ id: string; title: string }[]>([])
  const [showToast, setShowToast] = useState(false)

  const isRefDataReady = !isTypesPending && !isCurrsPending && !isApprsPending

  const myManagerId = myEmployeeData?.employee?.managerId ?? ''

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RaiseExpenseFormValues>({
    resolver: zodResolver(raiseExpenseFormSchema),
    defaultValues: {
      expenseTypeId: '',
      approverManagerId: '',
      title: '',
      description: '',
      expenseDate: todayIsoDate(),
      amount: undefined as unknown as number,
      currency: 'INR',
    },
  })

  // Pre-select manager once data loads
  useEffect(() => {
    if (myManagerId && approversData?.approvers.some((a) => a.id === myManagerId)) {
      setValue('approverManagerId', myManagerId)
    }
  }, [myManagerId, approversData, setValue])

  const currency = watch('currency')
  const amount = watch('amount')
  const debouncedCurrency = useDebouncedValue(currency, 300)
  const isForeignCurrency = debouncedCurrency !== '' && debouncedCurrency !== 'INR'
  const rateQuery = useCurrencyRate(debouncedCurrency, isForeignCurrency)

  const numericAmount = Number(amount)
  const previewAmountInInr =
    isForeignCurrency && rateQuery.data && Number.isFinite(numericAmount) && numericAmount > 0
      ? numericAmount * Number(rateQuery.data.inrPerUnit)
      : null

  useEffect(() => {
    if (!showToast) return
    const timer = setTimeout(() => setShowToast(false), 3000)
    return () => clearTimeout(timer)
  }, [showToast])


  const resetForm = useCallback((keepShared: boolean) => {
    const currentCurrency = keepShared ? currency : 'INR'
    const currentManager = keepShared ? watch('approverManagerId') : myManagerId
    setBills([])
    setServerError('')
    setUploadProgress(null)
    reset({
      expenseTypeId: '',
      approverManagerId: currentManager,
      title: '',
      description: '',
      expenseDate: todayIsoDate(),
      amount: undefined as unknown as number,
      currency: currentCurrency,
    })
  }, [currency, myManagerId, reset, watch])

  async function handleFormSubmit(values: RaiseExpenseFormValues, addAnother: boolean) {
    setServerError('')
    const validBills = bills.filter((b) => !b.error)

    try {
      const { expenseRequest } = await createExpenseRequest.mutateAsync({
        expenseTypeId: values.expenseTypeId,
        approverManagerId: values.approverManagerId,
        title: values.title,
        description: values.description || undefined,
        expenseDate: values.expenseDate,
        amount: values.amount,
        currency: values.currency,
      })

      if (validBills.length > 0) {
        setUploadProgress(`Uploading bills… 0 of ${validBills.length}`)
        let uploaded = 0
        for (const bill of validBills) {
          await uploadExpenseAttachment(expenseRequest.id, bill.file)
          uploaded++
          setUploadProgress(`Uploading bills… ${uploaded} of ${validBills.length}`)
        }
        setUploadProgress(null)
      }

      if (addAnother) {
        setSavedExpenses((current) => [...current, { id: expenseRequest.id, title: values.title }])
        resetForm(true)
        return
      }

      setShowToast(true)
      onClose()
      setSavedExpenses([])
      resetForm(false)
    } catch (submitError) {
      setUploadProgress(null)
      setServerError(errorMessage(submitError, 'Could not submit the expense. Please try again.'))
    }
  }

  function handleClose() {
    onClose()
    setSavedExpenses([])
    resetForm(false)
  }

  if (!open) return null

  return (
    <>
      <Modal title="Raise an expense" onClose={handleClose}>
        {!isRefDataReady ? (
          <LoadingState />
        ) : (
          <>
            {savedExpenses.length > 0 && (
              <div className="mb-5 rounded-lg border border-border bg-canvas px-3 py-2.5 text-sm text-ink-2">
                <p className="mb-1 font-medium text-ink">Added so far ({savedExpenses.length})</p>
                <ul className="space-y-0.5">
                  {savedExpenses.map((se) => (
                    <li key={se.id}>
                      <Link to={`/expenses/${se.id}`} className="text-primary hover:underline">{se.title}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {serverError && (
              <p className="mb-4 rounded-lg border border-error bg-error-bg px-3 py-2.5 text-sm text-error">{serverError}</p>
            )}

            {uploadProgress && (
              <div className="mb-4 flex items-center gap-2 rounded-lg border border-border bg-canvas px-3 py-2.5 text-sm text-ink-2">
                <Spinner size="sm" /> {uploadProgress}
              </div>
            )}

            <form
              id="raise-expense-form"
              onSubmit={handleSubmit((values) => handleFormSubmit(values, false))}
            >
              {/* Section 1: Details */}
              <div className="mb-6">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">Details</p>
                <FormSelect
                  id="expenseTypeId"
                  label="Expense type"
                  disabled={isSubmitting}
                  errorMessage={errors.expenseTypeId?.message}
                  {...register('expenseTypeId')}
                >
                  <option value="">Select a type</option>
                  {expenseTypesData!.expenseTypes.filter((t) => t.isActive).map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </FormSelect>
                <FormInput
                  id="title"
                  label="Title"
                  placeholder="e.g. Client visit taxi fare"
                  disabled={isSubmitting}
                  errorMessage={errors.title?.message}
                  {...register('title')}
                />
                <FormInput
                  id="expenseDate"
                  label="Date of expense"
                  type="date"
                  max={todayIsoDate()}
                  disabled={isSubmitting}
                  errorMessage={errors.expenseDate?.message}
                  {...register('expenseDate')}
                />
                <div className="mb-4">
                  <label htmlFor="description" className="mb-1 block text-sm font-medium text-ink-2">
                    Description (optional)
                  </label>
                  <textarea
                    id="description"
                    rows={2}
                    disabled={isSubmitting}
                    placeholder="Add any details…"
                    className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink-2 placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                    {...register('description')}
                  />
                  {errors.description && <p className="mt-1 text-sm text-error">{errors.description.message}</p>}
                </div>
              </div>

              {/* Section 2: Amount */}
              <div className="mb-6">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">Amount</p>
                <div className="mb-4">
                  <label htmlFor="amount" className="mb-1 block text-sm font-medium text-ink-2">Amount</label>
                  <div className="flex">
                    <select
                      disabled={isSubmitting}
                      className="rounded-l-md border border-r-0 border-border bg-canvas px-2.5 py-1.5 text-sm font-medium text-ink-2 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                      {...register('currency')}
                    >
                      {currenciesData!.currencies.map((c) => (
                        <option key={c.code} value={c.code}>{c.code}</option>
                      ))}
                    </select>
                    <input
                      id="amount"
                      type="number"
                      step="0.01"
                      min={0}
                      placeholder="Enter amount"
                      disabled={isSubmitting}
                      className={`w-full rounded-r-md border border-border px-3 py-1.5 text-sm text-ink-2 placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 ${
                        errors.amount ? 'border-error' : ''
                      }`}
                      {...register('amount', { valueAsNumber: true })}
                    />
                  </div>
                  {errors.amount && <p className="mt-1 text-sm text-error">{errors.amount.message}</p>}
                  {errors.currency && <p className="mt-1 text-sm text-error">{errors.currency.message}</p>}
                </div>
                {isForeignCurrency && (
                  <p className="-mt-2 mb-4 text-sm text-muted">
                    {rateQuery.isPending && 'Looking up rate…'}
                    {rateQuery.isError && 'Could not fetch rate — it’s calculated on submit.'}
                    {previewAmountInInr !== null && rateQuery.data && (
                      <>
                        ≈ <span className="font-medium text-ink">{formatInr(previewAmountInInr)}</span>
                        {' '}at 1 {debouncedCurrency} = ₹{Number(rateQuery.data.inrPerUnit).toFixed(2)}
                        {' '}<span className="text-muted">(rate of {formatExpenseDate(rateQuery.data.rateDate)})</span>
                        {' — final rate is fixed when you submit'}
                      </>
                    )}
                  </p>
                )}
              </div>

              {/* Section 3: Approval & Bills */}
              <div className="mb-6">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">Approval & bills</p>
                <FormSelect
                  id="approverManagerId"
                  label="Reporting manager"
                  disabled={isSubmitting}
                  errorMessage={errors.approverManagerId?.message}
                  {...register('approverManagerId')}
                >
                  <option value="">Select a manager</option>
                  {approversData!.approvers.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.fullName}{a.designation ? ` — ${a.designation}` : ''}
                    </option>
                  ))}
                </FormSelect>

                <BillDropZone bills={bills} onChange={setBills} />

                {/* What happens next */}
                <div className="mt-5 rounded-lg bg-canvas px-4 py-3">
                  <p className="mb-2 text-xs font-semibold text-muted">What happens next</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-2">
                    <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-warning" /> Manager approval</span>
                    <ArrowRight className="h-3 w-3 shrink-0 text-muted" />
                    <span className="flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5 text-on-leave" /> Admin approval</span>
                    <ArrowRight className="h-3 w-3 shrink-0 text-muted" />
                    <span className="flex items-center gap-1"><Wallet className="h-3.5 w-3.5 text-success" /> Payment</span>
                  </div>
                </div>
              </div>

              {/* Footer buttons inside the form so submit works */}
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
                <Button
                  type="submit"
                  fullWidth={false}
                  isLoading={isSubmitting}
                  disabled={bills.some((b) => b.error !== null)}
                >
                  {savedExpenses.length > 0 ? 'Submit and finish' : 'Submit'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  fullWidth={false}
                  disabled={isSubmitting || bills.some((b) => b.error !== null)}
                  onClick={handleSubmit((values) => handleFormSubmit(values, true))}
                >
                  Save and add another
                </Button>
              </div>
            </form>
          </>
        )}
      </Modal>

      {/* Toast */}
      {showToast && (
        <div className="fixed bottom-6 right-6 z-[60] flex items-center gap-2 rounded-lg border border-success/20 bg-success-bg px-4 py-2.5 text-sm font-medium text-success shadow-lg">
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
          Expense submitted
        </div>
      )}
    </>
  )
}

// ---- Page ----

export function MyExpensesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [drawerOpen, setDrawerOpen] = useState(() => searchParams.get('new') === '1')
  const [statusFilter, setStatusFilter] = useState<ExpenseStatus | 'ALL'>('ALL')
  const { data, isPending, isError } = useMyExpenses()
  const cancelExpenseRequest = useCancelExpenseRequest()

  // Clear ?new=1 from URL once drawer state is established
  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setSearchParams({}, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const expenses = data?.expenseRequests ?? []
  const summary = computeSummary(expenses)

  const filteredExpenses = statusFilter === 'ALL'
    ? expenses
    : expenses.filter((e) => e.status === statusFilter)

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold text-ink">My expenses</h1>
        <Button fullWidth={false} onClick={() => setDrawerOpen(true)}>
          <Plus className="mr-1.5 h-4 w-4" />
          Raise expense
        </Button>
      </div>

      {isPending ? (
        <LoadingState />
      ) : isError ? (
        <p className="text-sm text-error">Could not load your expenses. Please try again.</p>
      ) : (
        <>
          <SummaryCards summary={summary} />

          {/* Status filters */}
          <div className="mb-4 flex flex-wrap gap-1.5">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === opt.value
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-border bg-panel text-ink-2 hover:bg-row-hover'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {filteredExpenses.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-panel py-12">
              <Image className="h-8 w-8 text-muted" />
              <p className="text-sm text-muted">
                {statusFilter === 'ALL' ? 'No expenses yet. Raise your first expense above.' : 'No expenses in this category.'}
              </p>
            </div>
          ) : (
            <ResponsiveTable
              table={
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-left text-sm [&_td]:whitespace-nowrap [&_td]:px-3 [&_td]:py-2.5 [&_th]:whitespace-nowrap [&_th]:px-3 [&_th]:py-2.5">
                    <thead>
                      <tr className="border-b border-border bg-neutral text-xs text-ink-2">
                        <th className="font-medium">Date</th>
                        <th className="font-medium">Type</th>
                        <th className="font-medium">Title</th>
                        <th className="font-medium">Amount</th>
                        <th className="font-medium">INR</th>
                        <th className="font-medium">Status</th>
                        <th className="w-10 font-medium" />
                      </tr>
                    </thead>
                    <tbody className="bg-panel">
                      {filteredExpenses.map((expense) => (
                        <tr key={expense.id} className="group border-b border-border last:border-0 hover:bg-row-hover">
                          <td className="text-ink-2">{formatExpenseDate(expense.expenseDate)}</td>
                          <td className="text-ink-2">{expense.expenseType.name}</td>
                          <td>
                            <Link to={`/expenses/${expense.id}`} className="font-medium text-primary hover:underline">
                              {expense.title}
                            </Link>
                          </td>
                          <td className="text-ink-2">{formatMoney(expense.amount, expense.currency)}</td>
                          <td className="text-ink-2">{formatInr(expense.amountInInr)}</td>
                          <td><ExpenseStatusBadge status={expense.status} /></td>
                          <td className="text-right">
                            {expense.status === 'PENDING_MANAGER' && (
                              <button
                                type="button"
                                onClick={() => cancelExpenseRequest.mutate(expense.id)}
                                disabled={cancelExpenseRequest.isPending && cancelExpenseRequest.variables === expense.id}
                                className="rounded-md px-2 py-1 text-xs font-medium text-error sm:opacity-0 sm:transition-opacity hover:bg-error-bg sm:group-hover:opacity-100 disabled:opacity-50"
                              >
                                Cancel
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              }
              cards={filteredExpenses.map((expense) => (
                <div key={expense.id} className="rounded-xl border border-border bg-panel p-4">
                  <div className="flex items-start justify-between gap-2">
                    <Link to={`/expenses/${expense.id}`} className="font-medium text-primary hover:underline">
                      {expense.title}
                    </Link>
                    <ExpenseStatusBadge status={expense.status} />
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {formatExpenseDate(expense.expenseDate)} · {expense.expenseType.name}
                  </p>
                  <p className="mt-1 text-sm text-ink-2">{formatMoney(expense.amount, expense.currency)}</p>
                  {expense.status === 'PENDING_MANAGER' && (
                    <button
                      type="button"
                      onClick={() => cancelExpenseRequest.mutate(expense.id)}
                      disabled={cancelExpenseRequest.isPending && cancelExpenseRequest.variables === expense.id}
                      className="mt-2 rounded-md px-2 py-1 text-xs font-medium text-error hover:bg-error-bg disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              ))}
            />
          )}

          {cancelExpenseRequest.isError && (
            <p className="mt-3 text-sm text-error">
              {errorMessage(cancelExpenseRequest.error, 'Could not cancel the request.')}
            </p>
          )}

          <p className="mt-3 text-xs text-muted">
            Showing {filteredExpenses.length} of {expenses.length} expenses
          </p>
        </>
      )}

      <RaiseExpenseDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </div>
  )
}

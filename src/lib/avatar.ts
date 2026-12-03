const AVATAR_COLORS = [
  'bg-[#D4A574] text-white',
  'bg-[#A67B5B] text-white',
  'bg-[#C4956A] text-white',
  'bg-[#7D9B8F] text-white',
  'bg-[#B0908A] text-white',
  'bg-[#9A8BB0] text-white',
  'bg-[#8FA8A0] text-white',
  'bg-[#B8A07A] text-white',
]

export function avatarColorClass(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

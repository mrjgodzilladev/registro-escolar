export const roles = {
  teacher: 'Professor', office: 'Secretaria', director: 'Direção', admin: 'Administração técnica',
} as const
export type Role = keyof typeof roles
export const states = {
  registered: 'Registrada', review: 'Em análise', following: 'Em acompanhamento', closed: 'Concluída',
} as const
export type State = keyof typeof states
export const transitions: Record<State, readonly State[]> = {
  registered: ['review'], review: ['following', 'closed'],
  following: ['review', 'closed'], closed: ['review'],
}
export const permissions = {
  incidents: ['teacher', 'office', 'director'],
  school: ['office'],
  follow: ['office', 'director'],
  decide: ['director'],
  accounts: ['admin'],
} satisfies Record<string, Role[]>
export type Permission = keyof typeof permissions
export function allowed(role: Role, permission: Permission) {
  return (permissions[permission] as Role[]).includes(role)
}

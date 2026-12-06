export const brl0 = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(v)
export const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`

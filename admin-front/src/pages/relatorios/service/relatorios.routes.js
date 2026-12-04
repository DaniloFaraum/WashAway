export const RELATORIOS_ROUTES = {
  resumo: (periodo, data) => {
    const query = new URLSearchParams({ periodo })
    if (data) query.set('data', data)
    return `/relatorios?${query}`
  },
}

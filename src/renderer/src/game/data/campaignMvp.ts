export type CityNode = { id: string; name: string; x: number; y: number }

export const campaignMvp = {
  nodes: [
    { id: 'kyiv', name: 'Kyiv', x: 260, y: 180 },
    { id: 'chernihiv', name: 'Chernihiv', x: 360, y: 120 },
    { id: 'dnipro', name: 'Dnipro', x: 520, y: 320 },
    { id: 'kherson', name: 'Kherson', x: 520, y: 430 },
  ] as CityNode[],
  edges: [
    ['kyiv', 'chernihiv'],
    ['kyiv', 'dnipro'],
    ['dnipro', 'kherson'],
  ] as [string, string][],
}

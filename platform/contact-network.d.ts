import type { NetworkData } from '../../.active/contacts/ui/graph'
export type { NetworkData }

export function mountNetwork(host: HTMLElement, onSelect: (id: string, browse: boolean) => void): {
  render(data: NetworkData, focusId: string): void
  focusGraph(): void
  close(): void
}

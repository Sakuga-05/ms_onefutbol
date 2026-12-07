export const ACTIVE_AFICIONADO_LOOKUP = Symbol('ACTIVE_AFICIONADO_LOOKUP');

export interface ActiveAficionadoLookup {
  findActiveByEmail(email: string): Promise<{ id: number } | null>;
}

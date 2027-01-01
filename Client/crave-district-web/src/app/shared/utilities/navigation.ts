/** A link rendered by an area layout's primary navigation. */
export interface NavLink {
  label: string;
  path: string;
}

export type LayoutArea = 'public' | 'pos' | 'kitchen' | 'admin';

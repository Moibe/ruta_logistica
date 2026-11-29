import { error } from '@sveltejs/kit';
import { tieneInteriorPuerto } from '$lib/domain/puertosInterior';

// Client-only: the close-up reads the running game (`sim`) and fetches its drawing.
export const ssr = false;

export function load({ params }) {
  if (!tieneInteriorPuerto(params.id)) error(404, 'Este puerto no tiene vista por dentro');
  return { id: params.id };
}

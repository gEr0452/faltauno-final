let token: string | null = null;
let alVencerSesion: (() => void) | null = null;

export const getToken = () => token;
export const setToken = (nuevoToken: string | null) => {
  token = nuevoToken;
};

export const setAlVencerSesion = (accion: (() => void) | null) => {
  alVencerSesion = accion;
};
export const avisarSesionVencida = () => alVencerSesion?.();
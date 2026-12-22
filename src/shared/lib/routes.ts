export const url = (path = '') => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
export const catalog = url('catalog/');
export const request = url('request/');
export const pipes = `${catalog}black/pipes/`;
export const profile = `${pipes}profile/`;
export const pipeCardPath = (id: string) => `${pipes}product/${id}/`;

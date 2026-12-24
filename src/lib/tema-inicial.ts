/**
 * Se ejecuta antes de pintar la página para aplicar el tema guardado (o el del sistema)
 * y el tamaño de letra sin parpadeo.
 */
export const scriptTemaInicial = `(function(d){try{var t=localStorage.getItem('lector-tema');if(t!=='claro'&&t!=='oscuro')t=matchMedia('(prefers-color-scheme: light)').matches?'claro':'oscuro';d.tema=t;d.tam=localStorage.getItem('lector-tam')||'normal'}catch(e){}})(document.documentElement.dataset)`;

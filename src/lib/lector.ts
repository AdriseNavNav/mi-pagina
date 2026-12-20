/**
 * Script que corre antes de pintar la página para aplicar el tema guardado
 * (o el del sistema) sin parpadeo. Debe ir dentro del elemento #lector-libro.
 */
export const scriptTemaInicial = `(function(){try{var el=document.currentScript.parentElement;var t=localStorage.getItem('lector-tema');if(t!=='claro'&&t!=='oscuro'){t=matchMedia('(prefers-color-scheme: light)').matches?'claro':'oscuro'}el.dataset.tema=t;var s=localStorage.getItem('lector-tam');if(s)el.dataset.tam=s}catch(e){}})()`;

# Direcciones visuales de X-Ray

El laboratorio del Paso A reconstruyó tres cortes con el informe de Nuvanza. Los tiempos de los dos primeros cortes se medían desde la primera fuente registrada. El cierre usaba 140 s como dato de laboratorio.

## A · Laboratorio líquido

**Idea.** Una presentación oscura en la que el vidrio naranja de la landing ocupa la escena y las pruebas aparecen sobre una superficie de carbono ahumado. En escritorio la escultura se extiende hacia el borde derecho. A 390 px tiene un encuadre propio entre el titular y los hallazgos, con el selector de escenas al pie.

**Recorrido.** La lectura muestra el dominio y la primera fuente. Cuando la etapa de competencia termina, aparecen los nombres con la cita al lado. La escena final abre la portada y permite saltar a las demostraciones conceptuales existentes. La portada da paso a una matriz de impacto y esfuerzo en la que cada punto lleva a la oportunidad y su evidencia. El cierre muestra la duración y ofrece revisar una oportunidad en una sesión estratégica sin costo.

**Vidrio y movimiento.** Un reflejo recorre la escultura durante la lectura. Los hallazgos se asientan en una breve secuencia cuando aparece la escena correspondiente. El vidrio ahumado concentra el desenfoque en el plano de lectura. El reflejo se pausa al ocultar la pestaña o salir de la escena. La imagen base funciona estática con movimiento reducido o sin WebGL.

**Tipografía y marca.** Geist variable arma titulares compactos. Geist Mono distingue el dominio, las escalas y el reloj. El carbono, el naranja y el encuadre de la escultura de portada retoman la cara más cinematográfica de Nuvanza.

## B · Cristal editorial

**Idea.** Una investigación que se lee como un cuaderno de campo abierto. El texto y las citas siguen una columna de lectura marfil, frente a una vitrina con la pieza de inteligencia. En móvil, la vitrina se transforma en una franja y las etapas quedan accesibles arriba.

**Recorrido.** La primera escena abre con el sitio y el registro de su fuente. La segunda presenta la lista de competidores como un índice con citas. La tercera abre la portada y las demostraciones conceptuales existentes. En el informe se pueden comparar los dos puntajes de cada oportunidad en la misma fila y abrir su evidencia. El cierre lleva de los 140 s de la muestra a una pregunta concreta para el equipo y una sola acción.

**Vidrio y movimiento.** El vidrio es esmerilado, con un borde fino que conserva la separación entre texto e imagen. Al cierre, un velo breve se retira de la vitrina. La fotografía y las citas quedan disponibles con el movimiento desactivado.

**Tipografía y marca.** Instrument Serif itálica lleva el titular y la duración. Geist sostiene la lectura y Geist Mono identifica citas y puntajes. La composición recoge el marfil y la voz editorial de la landing, con el naranja concentrado en la escultura y los datos destacados.

## Dirección elegida y construida

**Cristal editorial**, con la matriz impacto × esfuerzo y el cierre naranja de Laboratorio líquido. La presentación ocupa la ventana y sigue las etapas de la investigación. La escultura WebGL deforma y fusiona gotas de vidrio entre escenas, con reflejos y refracción detrás de los paneles esmerilados. Las flechas, el teclado y el gesto lateral permiten revisar etapas ya disponibles. «Hay hallazgos nuevos» permite volver al punto más reciente.

La portada muestra los conteos del informe. El resumen conserva el detalle plegado, la matriz competitiva fija su primera columna y los puntos de impacto × esfuerzo abren la evidencia de cada oportunidad. Las soluciones muestran sus flujos y la demostración, y el roadmap ordena sus acciones en una línea de tiempo. Las citas llevan al índice de fuentes.

El cierre usa el intervalo entre la creación y la finalización de cada investigación. La sesión estratégica tiene la acción principal. La oferta por correo aparece en la muestra local o cuando `XRAY_EMAIL_DELIVERY=1`. El fixture conserva las fechas de sus fuentes y muestra ese intervalo de consulta, ya que no registra la duración de la ejecución.

Para revisar, abre `/xray?replay=demo`, agrega `&scene=N` para fijar una escena del 1 al 8 o visita `/xray/r/demo` para el informe. Inicia el servidor local con `XRAY_FIXTURE=1`.

export const privacyPolicyLink = { href: "/privacidad", label: "Política de privacidad" }
export const reportConsentVersion = "2026-12-11"

export const reportEmailOffer = {
  title: "Recibir mi informe y plan gratuito",
  consent: "Autorizo a Nuvanza a guardar mis datos para enviarme el informe y el plan de 30 días.",
  marketing: "Quiero recibir comunicaciones comerciales de Nuvanza sobre esta investigación. Puedo retirar este permiso cuando quiera.",
  submit: "Enviar mi informe y plan →",
  success: (email: string) => `Listo. Te enviamos el informe y el plan a ${email}. Si no llega en unos minutos, revisa spam.`,
}

export const strategyOffer = {
  title: "Agendar mi sesión estratégica",
  benefits: [
    "Sesión estratégica gratuita",
    "Revisión personalizada de tu informe",
    "Diagnóstico de tu empresa",
    "Diseño preliminar de una solución",
    "Propuesta personalizada",
  ],
  first30: "Si implementas tu solución con Nuvanza, los primeros 30 días de mantenimiento van bonificados después de la puesta en marcha. La implementación es pagada; consumos externos y condiciones se definen en la propuesta.",
}

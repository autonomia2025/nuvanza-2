// Hides personal contact data that visitors may type into free-text answers.
// Answers are stored and later sent to the AI model; neither should hold
// emails, phone numbers or Chilean RUTs.
const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/giu
const RUT = /\b\d{1,2}\.?\d{3}\.?\d{3}-[\dkK]\b/g
const INTERNATIONAL_PHONE = /\+\d[\d\s().-]{6,}\d/g
const CHILEAN_MOBILE = /\b9[\s.-]?\d{4}[\s.-]?\d{4}\b/g

export function scrubContactData(text: string) {
  return text
    .replace(EMAIL, "[correo oculto]")
    .replace(RUT, "[RUT oculto]")
    .replace(INTERNATIONAL_PHONE, "[teléfono oculto]")
    .replace(CHILEAN_MOBILE, "[teléfono oculto]")
}

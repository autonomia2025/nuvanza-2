export const COMPANY = {
  brand: "Nuvanza",
  legalName: null as string | null,
  rut: null as string | null,
  address: null as string | null,
  city: null as string | null,
  contactEmail: "hola@nuvanza.cl" as string | null,
  privacyEmail: null as string | null,
  linkedin: null as string | null,
  instagram: null as string | null,
  whatsapp: null as string | null,
  legalUpdatedAt: "2026-12-11",
}

export function companyPrivacyEmail() {
  return COMPANY.privacyEmail ?? COMPANY.contactEmail
}

export function missingCompanyFacts(): string[] {
  const facts = [
    ["razón social", COMPANY.legalName],
    ["RUT", COMPANY.rut],
    ["domicilio legal", COMPANY.address],
    ["ciudad de los tribunales competentes", COMPANY.city],
    ["correo de privacidad o de contacto", companyPrivacyEmail()],
  ] as const

  return facts.filter(([, value]) => value === null).map(([label]) => label)
}

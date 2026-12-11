import { afterEach, describe, expect, it } from "vitest"
import { COMPANY, companyPrivacyEmail, missingCompanyFacts } from "./company"

const original = { ...COMPANY }
const complete = {
  legalName: "Empresa de prueba",
  rut: "RUT de prueba",
  address: "Domicilio de prueba",
  city: "Ciudad de prueba",
  contactEmail: "contacto@example.test",
  privacyEmail: null,
  linkedin: null,
  instagram: null,
  whatsapp: null,
}

afterEach(() => {
  Object.assign(COMPANY, original)
})

describe("missingCompanyFacts", () => {
  it("enumera cada dato legal faltante", () => {
    Object.assign(COMPANY, {
      legalName: null,
      rut: null,
      address: null,
      city: null,
      contactEmail: null,
      privacyEmail: null,
    })
    expect(missingCompanyFacts()).toEqual([
      "razón social",
      "RUT",
      "domicilio legal",
      "ciudad de los tribunales competentes",
      "correo de privacidad o de contacto",
    ])
  })

  it("acepta el correo de contacto sin exigir un correo de privacidad ni redes sociales", () => {
    Object.assign(COMPANY, complete)
    expect(companyPrivacyEmail()).toBe(complete.contactEmail)
    expect(missingCompanyFacts()).toEqual([])
  })

  it("usa el correo de privacidad cuando está disponible", () => {
    const privacyEmail = "privacidad@example.test"
    Object.assign(COMPANY, complete, { privacyEmail })
    expect(companyPrivacyEmail()).toBe(privacyEmail)
    COMPANY.contactEmail = null
    expect(missingCompanyFacts()).toEqual([])
  })
})

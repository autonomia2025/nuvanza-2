import { describe, expect, it } from "vitest"
import { scrubContactData } from "./contact-scrub"

describe("scrubContactData", () => {
  it("hides emails, RUTs and phone numbers", () => {
    expect(scrubContactData("Escríbanle a Ana.Pérez@empresa.cl o al +56 9 8765 4321."))
      .toBe("Escríbanle a [correo oculto] o al [teléfono oculto].")
    expect(scrubContactData("Mi RUT es 12.345.678-K y mi celular 987654321"))
      .toBe("Mi RUT es [RUT oculto] y mi celular [teléfono oculto]")
    expect(scrubContactData("Llamar al 9 1234-5678")).toBe("Llamar al [teléfono oculto]")
  })

  it("keeps business figures, years and ranges", () => {
    const text = "Vendemos US$ 1.200.000 al año, 2.500 clientes, 35% de margen, desde 2019 y entre 2024-2025."
    expect(scrubContactData(text)).toBe(text)
  })
})

import { join } from "node:path"
import type { ReactNode } from "react"
import { Document, Font, Image, Line, Link, Page, Rect, StyleSheet, Svg, Text, View } from "@react-pdf/renderer"
import { founderCopy, paragraphs, plainCopy } from "./founder"
import { planBookingUrl, type PlanModel } from "./model"

const color = { carbon: "#171717", ivory: "#F7F5F0", signal: "#FF5926", ink: "#A4340D", mineral: "#D8D6D0",
  muted: "#544E46", warm: "#F1E8DB", white: "#FFFCF7" }
const fontPath = (file: string) => join(process.cwd(), "lib/xray/plan/fonts", file)
const logo = join(process.cwd(), "public/assets/logo-light.png")

Font.register({ family: "Geist", fonts: [
  { src: fontPath("Geist-Regular.ttf"), fontWeight: 400 },
  { src: fontPath("Geist-Medium.ttf"), fontWeight: 500 },
  { src: fontPath("Geist-SemiBold.ttf"), fontWeight: 600 },
  { src: fontPath("Geist-Bold.ttf"), fontWeight: 700 },
  { src: fontPath("Geist-Black.ttf"), fontWeight: 900 },
] })
Font.register({ family: "Geist Mono", fonts: [
  { src: fontPath("GeistMono-Regular.ttf"), fontWeight: 400 },
  { src: fontPath("GeistMono-Medium.ttf"), fontWeight: 500 },
] })
Font.register({ family: "Instrument Serif", src: fontPath("InstrumentSerif-Italic.woff"), fontStyle: "italic" })
Font.registerHyphenationCallback((word) => [word])

// Long identifiers can wrap at grapheme boundaries without adding a printed hyphen.
const graphemes = new Intl.Segmenter("es", { granularity: "grapheme" })
function breakLongWord(word: string) {
  if (word.length <= 26) return [word]
  const characters = Array.from(graphemes.segment(word), ({ segment }) => segment)
  const parts = []
  for (let i = 0; i < characters.length; i += 16) {
    parts.push({ string: characters.slice(i, i + 16).join(""), hyphen: null })
  }
  return parts
}

function compact(text: string, limit: number) {
  const characters = Array.from(graphemes.segment(text), ({ segment }) => segment)
  return characters.length > limit ? `${characters.slice(0, limit - 1).join("").trimEnd()}…` : text
}

const s = StyleSheet.create({
  page: { backgroundColor: color.ivory, color: color.carbon, fontFamily: "Geist", fontSize: 10.5, lineHeight: 1.36,
    paddingTop: 50, paddingHorizontal: 52, paddingBottom: 58 },
  dark: { backgroundColor: color.carbon, color: color.ivory, paddingTop: 47, paddingBottom: 47, minHeight: 841.89 },
  mono: { fontFamily: "Geist Mono", fontWeight: 500, fontSize: 10, letterSpacing: 1.1, textTransform: "uppercase" },
  label: { color: color.ink, marginBottom: 9 },
  heading: { fontSize: 44, fontWeight: 900, letterSpacing: -2.8, lineHeight: 1.02, marginBottom: 17 },
  body: { marginBottom: 8 },
  bold: { fontWeight: 700 },
  group: { marginBottom: 8 },
  listColumns: { flexDirection: "row", gap: 18 },
  listColumn: { flex: 1 },
  bullet: { flexDirection: "row", marginBottom: 2 },
  marker: { width: 22, color: color.ink, fontFamily: "Geist Mono", fontSize: 10, flexShrink: 0 },
  listText: { flex: 1 },
  footer: { position: "absolute", top: 790, left: 52, width: 491, borderTopWidth: 1, borderColor: color.mineral },
  footerText: { position: "absolute", top: 799, left: 52, fontFamily: "Geist Mono", fontSize: 10, color: color.muted, width: 448 },
  folio: { position: "absolute", top: 799, left: 510, width: 33, textAlign: "right",
    fontFamily: "Geist Mono", fontWeight: 500, fontSize: 10, color: color.ink },
  logo: { width: 111, height: 23.5 },
  coverTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  coverTitle: { fontSize: 107, fontWeight: 900, lineHeight: .97, letterSpacing: -7, marginTop: 75 },
  coverSubtitle: { fontSize: 40, fontWeight: 900, letterSpacing: -2, lineHeight: 1.02, marginTop: 16 },
  serif: { fontFamily: "Instrument Serif", fontStyle: "italic", fontWeight: 400, letterSpacing: 0 },
  orange: { color: color.signal },
  coverDescription: { width: 340, fontSize: 13, marginTop: 21 },
  prepared: { borderTopWidth: 1, borderColor: "#6F6963", paddingTop: 13 },
  coverCompany: { fontSize: 16, fontWeight: 700, lineHeight: 1.2 },
  coverDate: { color: color.mineral, marginTop: 7 },
  manifesto: { width: 407, fontSize: 15, marginTop: 12 },
  quote: { borderLeftWidth: 3, borderColor: color.signal, paddingLeft: 17, marginTop: 16 },
  quoteText: { fontSize: 27, lineHeight: 1.05, color: color.ink },
  industry: { borderLeftWidth: 2, borderColor: color.signal, paddingLeft: 11, marginBottom: 9,
    fontSize: 10, lineHeight: 1.25, color: color.muted },
  card: { backgroundColor: color.white, borderWidth: 1, borderColor: color.mineral, marginBottom: 6, padding: "6 8",
    flexDirection: "row" },
  cardNumber: { color: color.ink, fontFamily: "Geist Mono", fontWeight: 500, width: 34, fontSize: 12 },
  cardBody: { flex: 1 },
  cardTitle: { fontWeight: 700, fontSize: 13, lineHeight: 1.16, marginBottom: 4 },
  cardLine: { marginBottom: 3, fontSize: 10 },
  note: { color: color.muted, marginTop: 8, marginBottom: 9 },
  solutionTitle: { fontSize: 22, fontWeight: 700, letterSpacing: -.6, lineHeight: 1.16, marginBottom: 10 },
  flowRow: { flexDirection: "row", marginBottom: 9 },
  flowRail: { width: 33, flexShrink: 0 },
  flowCopy: { flex: 1, borderBottomWidth: 1, borderColor: color.mineral, paddingBottom: 7 },
  integrations: { backgroundColor: color.warm, marginTop: 12, padding: 14 },
  rule: { height: 3, backgroundColor: color.signal, width: 42, marginBottom: 13 },
  weekHero: { flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderColor: color.mineral,
    paddingBottom: 12, marginBottom: 12 },
  weekNum: { fontSize: 80, fontWeight: 900, letterSpacing: -6, lineHeight: 1, width: 111, flexShrink: 0 },
  weekTitle: { fontWeight: 900, fontSize: 32, lineHeight: 1.02, letterSpacing: -1.8 },
  continuation: { borderBottomWidth: 1, borderColor: color.mineral, paddingBottom: 8, marginBottom: 20 },
  continuationRow: { flexDirection: "row", justifyContent: "space-between" },
  continuationTitle: { fontWeight: 700, fontSize: 16, letterSpacing: -.3 },
  days: { marginTop: 8, marginBottom: 2 },
  dayTitle: { fontSize: 16, fontWeight: 700, letterSpacing: -.45, lineHeight: 1.2, marginBottom: 8 },
  result: { backgroundColor: color.carbon, color: color.ivory, padding: 18, marginTop: 12 },
  example: { backgroundColor: color.warm, borderLeftWidth: 2, borderColor: color.signal, padding: 11, marginBottom: 10 },
  table: { marginTop: 15, borderTopWidth: 1, borderColor: color.carbon },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 14, paddingHorizontal: 10,
    borderBottomWidth: 1, borderColor: color.mineral },
  columnStage: { width: 116, paddingRight: 10 },
  columnOutcome: { flex: 1, paddingRight: 10 },
  columnStatus: { width: 60, alignItems: "center", textAlign: "center" },
  offer: { backgroundColor: color.warm, borderLeftWidth: 3, borderColor: color.signal, padding: 16, marginTop: 10 },
  buttons: { flexDirection: "row", alignItems: "center", marginTop: 14, gap: 15 },
  button: { backgroundColor: color.signal, color: color.carbon, fontWeight: 700, textDecoration: "none", padding: "9 12" },
  secondaryLink: { color: color.ink, fontWeight: 600 },
  mindsetLine: { fontSize: 30, lineHeight: 1.07, fontWeight: 900, letterSpacing: -1.2, marginBottom: 11 },
  backCopy: { width: 365, marginTop: 19 },
  backQuote: { color: color.signal, fontSize: 36, lineHeight: 1, marginTop: 10, width: 400 },
  signature: { marginTop: "auto" },
  siteLink: { color: color.ivory, fontSize: 10, marginTop: 6 },
})

function Body({ children }: { children: ReactNode }) {
  return <Text style={s.body} hyphenationCallback={breakLongWord}>{children}</Text>
}

function List({ lines, columns = false }: { lines: string[]; columns?: boolean }) {
  const items = lines.map((line, index) => {
    const [, marker, copy] = /^(?:([-*]|\d+\.) )?(.+)$/su.exec(line)!
    return <View style={s.bullet} wrap={false} key={index}>
      <Text style={s.marker}>{marker === "-" || marker === "*" || !marker ? "•" : marker}</Text>
      <Text style={s.listText} hyphenationCallback={breakLongWord}>{copy}</Text>
    </View>
  })
  if (!columns || items.length < 4) return <View style={s.group}>{items}</View>
  const middle = Math.ceil(items.length / 2)
  return <View style={[s.group, s.listColumns]} wrap={false}>
    <View style={s.listColumn}>{items.slice(0, middle)}</View>
    <View style={s.listColumn}>{items.slice(middle)}</View>
  </View>
}

function Copy({ text, columns }: { text: string; columns?: boolean }) {
  return paragraphs(text).map((block) => /^([-*]|\d+\.) /u.test(block)
    ? <List key={block} lines={block.split("\n")} columns={columns} />
    : <Text key={block} style={block.startsWith("**") ? [s.body, s.bold] : s.body}
      minPresenceAhead={block.startsWith("**") ? 17 : 0}>{plainCopy(block)}</Text>)
}

function Interior({ company, children }: { company: string; children: ReactNode }) {
  return <Page size="A4" style={s.page}>
    <View fixed style={s.footer} />
    <Text fixed style={s.footerText} hyphenationCallback={breakLongWord}>{`Nuvanza · 30 días · ${compact(company, 120)}`}</Text>
    <Text fixed style={s.folio} render={({ pageNumber }) => String(pageNumber).padStart(2, "0")} />
    {children}
  </Page>
}

function Horizon({ back = false }: { back?: boolean }) {
  return <Svg width={491} height={back ? 56 : 124} viewBox="0 0 491 124" preserveAspectRatio="none">
    <Line x1={0} y1={105} x2={491} y2={105} stroke="#6F6963" strokeWidth={1} />
    {Array.from({ length: 30 }, (_, i) => {
      const height = 12 + (i / 29) ** 1.8 * 82
      return <Rect key={i} x={i * 16.5} y={105 - height} width={i === 29 ? 12 : 7} height={height}
        fill={i < 21 ? color.mineral : color.signal} opacity={i < 21 ? 0.29 + i * .022 : .44 + (i - 21) * .07} />
    })}
  </Svg>
}

function Cover({ model, copy }: { model: PlanModel; copy: ReturnType<typeof founderCopy>["cover"] }) {
  const [description, prepared] = paragraphs(copy.body)
  const [before, after] = copy.subtitle.split("nueva")
  const date = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(model.generatedAt))

  return <Page size="A4" style={[s.page, s.dark]} wrap={false}>
    <View style={s.coverTop}>
      <Image src={logo} style={s.logo} />
      <Text style={[s.mono, s.orange]}>Nuvanza X-Ray</Text>
    </View>
    <Text style={s.coverTitle}>{copy.title}</Text>
    <Text style={s.coverSubtitle}>{before}<Text style={[s.serif, s.orange]}>nueva</Text>{after}</Text>
    <Text style={s.coverDescription}>{plainCopy(description)}</Text>
    <View style={{ marginTop: 37, marginBottom: 20 }}><Horizon /></View>
    <View style={s.prepared}>
      <Text style={s.mono}>{prepared.split("[")[0].trim()}</Text>
      <Text style={s.coverCompany} hyphenationCallback={breakLongWord}>{compact(model.company, 240)}.</Text>
      <Text style={[s.mono, s.coverDate]}>{date}</Text>
    </View>
  </Page>
}

function StartingPoint({ model, copy }: { model: PlanModel; copy: ReturnType<typeof founderCopy>["startingPoint"] }) {
  const [intro, label, , note, closing] = paragraphs(copy.body)
  return <Interior company={model.company}>
    <Text style={s.heading}>{copy.title}</Text>
    {model.company !== compact(model.company, 240) && <Body>{model.company}</Body>}
    <Body>{intro}</Body>
    {model.industry && <Text style={s.industry} hyphenationCallback={breakLongWord}><Text style={s.bold}>Contexto de mercado</Text>{"\n"}{model.industry}</Text>}
    {model.opportunities.length ? <>
      <Text style={[s.mono, s.label]} minPresenceAhead={72}>
        {model.opportunities.length === 3 ? plainCopy(label).replace(/:$/u, "") : "Tus oportunidades iniciales"}
      </Text>
      {model.opportunities.map(({ id, title, problem, hypothesis }, index) => <View key={id} style={s.card} wrap={false}>
        <Text style={s.cardNumber}>0{index + 1}</Text>
        <View style={s.cardBody}>
          <Text style={s.cardTitle} hyphenationCallback={breakLongWord}>{title}</Text>
          <Text style={s.cardLine} hyphenationCallback={breakLongWord}><Text style={s.bold}>Problema</Text> · {problem}</Text>
          <Text style={{ fontSize: 10 }} hyphenationCallback={breakLongWord}><Text style={s.bold}>Hipótesis</Text> · {hypothesis}</Text>
        </View>
      </View>)}
      <Text style={s.note}>{note}</Text>
    </> : <View style={s.example} wrap={false}>
      <Text style={s.bold}>Tus oportunidades iniciales</Text>
      <Text>En la sesión estratégica podemos revisar dónde conviene empezar y qué conviene validar con tu equipo.</Text>
    </View>}
    <Body>{closing}</Body>
  </Interior>
}

function Initiative({ initiative, company }: { initiative: NonNullable<PlanModel["firstInitiative"]>; company: string }) {
  const longFlow = initiative.flow.reduce((length, step) => length + step.description.length, 0) > 2_600
  return <Interior company={company}>
    <Text style={[s.mono, s.label]}>Propuesta preliminar del informe X-Ray</Text>
    <Text id="primera-iniciativa" style={s.heading}>Primera iniciativa tecnológica sugerida</Text>
    <Text style={s.solutionTitle} hyphenationCallback={breakLongWord}>{initiative.title}</Text>
    <Text style={[s.mono, s.label]} minPresenceAhead={45}>Flujo propuesto</Text>
    {initiative.flow.map(({ title, description }, index) => <View key={index} style={s.flowRow}>
      <View style={s.flowRail}>
        <Svg width={24} height={37} viewBox="0 0 24 37">
          <Rect x={5} y={3} width={13} height={13} fill={color.signal} />
          {index < initiative.flow.length - 1 && <Line x1={11.5} y1={16} x2={11.5} y2={37} stroke={color.ink} strokeWidth={1} />}
        </Svg>
      </View>
      <View style={s.flowCopy}>
        <Text style={s.cardTitle} hyphenationCallback={breakLongWord} minPresenceAhead={23}>{title}</Text>
        <Text hyphenationCallback={breakLongWord}>{description}</Text>
      </View>
    </View>)}
    {initiative.integrations.length > 0 && <View style={s.integrations} break={longFlow}>
      <Text style={[s.mono, s.label]} minPresenceAhead={38}>Integraciones propuestas</Text>
      {initiative.integrations.map(({ name, purpose }, index) => <Body key={index}><Text style={s.bold}>{name}</Text> · {purpose}</Body>)}
    </View>}
  </Interior>
}

type Week = ReturnType<typeof founderCopy>["weeks"][number]

function Day({ day, children }: { day: Week["days"][number]; children?: ReactNode }) {
  return <View style={s.days}>
    <Text style={s.dayTitle} minPresenceAhead={40}>{day.title}</Text>
    <Copy text={day.body} columns />
    {children}
  </View>
}

function Addition({ title, lines }: { title: string; lines: string[] }) {
  return <View style={s.example} wrap={false}>
    <Text style={[s.mono, s.label]}>{title}</Text>
    <List lines={lines} />
  </View>
}

function DayContext({ model, week, day }: { model: PlanModel; week: number; day: number }) {
  if (week === 0 && day === 2 && model.competitors.length > 0) {
    return <Addition title="Competidores incluidos en tu informe" lines={model.competitors} />
  }
  if (week === 1 && day === 0 && model.sectorExamples.length > 0) {
    return <Addition title="Posibles aplicaciones para tu sector" lines={model.sectorExamples} />
  }
  if (week === 1 && day === 2 && model.firstInitiative) {
    return <View style={s.example} wrap={false}>
      <Text style={[s.mono, s.label]}>Ejemplo de proceso futuro · Propuesta preliminar</Text>
      <Text style={s.cardTitle} hyphenationCallback={breakLongWord}>{model.firstInitiative.title}</Text>
      <Link src="#primera-iniciativa" style={s.secondaryLink}>Consultar el flujo propuesto</Link>
    </View>
  }
  if (week === 2 && day === 1 && model.indicators.length > 0) {
    return <Addition title="Indicadores recomendados para tu empresa" lines={model.indicators} />
  }
  return null
}

function WeekPages({ week, index, model }: { week: Week; index: number; model: PlanModel }) {
  // Week two has more space reserved for the suggested applications and process.
  const split = index === 1 ? 1 : 2
  const days = week.days.map((day, position) => index === 0 && position === 2 && !model.competitors.length
    ? { ...day, body: day.body.replace("Revisa el análisis de competencia incluido en tu informe X-Ray.",
      "Revisa lo que tu informe X-Ray indica sobre tu entorno competitivo.") }
    : day)
  return <>
    <Interior company={model.company}>
      <View style={s.weekHero} wrap={false}>
        <Text style={s.weekNum}>{week.label.split(" ")[1]}</Text>
        <View style={{ flex: 1 }}>
          <View style={s.rule} />
          <Text style={[s.mono, s.label]}>{week.label} · {week.range}</Text>
          <Text style={s.weekTitle}>{week.title}</Text>
        </View>
      </View>
      {week.opening.map((item) => <Body key={item}>{item}</Body>)}
      {days.slice(0, split).map((day, i) => <Day key={day.title} day={day}>
        <DayContext model={model} week={index} day={i} />
      </Day>)}
    </Interior>
    <Interior company={model.company}>
      <View style={s.continuation}>
        <View style={s.continuationRow}>
          <Text style={[s.mono, s.label]}>{week.label}</Text>
          <Text style={s.mono}>{week.range}</Text>
        </View>
        <Text style={s.continuationTitle}>{week.title}</Text>
      </View>
      {days.slice(split).map((day, i) => <Day key={day.title} day={day}>
        <DayContext model={model} week={index} day={i + split} />
      </Day>)}
      <View style={s.result} wrap={false}>
        <Text style={[s.mono, s.orange, { marginBottom: 7 }]}>{week.result.title}</Text>
        {paragraphs(week.result.outcome).map((item) => <Text key={item} style={{ marginBottom: 4 }}>{item}</Text>)}
      </View>
      <View style={s.quote} wrap={false}>
        <Text style={[s.mono, s.label]}>Pregunta de la semana</Text>
        <Text style={[s.serif, s.quoteText]}>{week.question}</Text>
      </View>
    </Interior>
  </>
}

function Roadmap({ copy, company }: { copy: ReturnType<typeof founderCopy>["roadmap"]; company: string }) {
  const [intro, table] = paragraphs(copy.body)
  const [titles, , ...rows] = table.split("\n").map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()))
  return <Interior company={company}>
    <Text style={s.heading}>{copy.title}</Text>
    <Body>{intro}</Body>
    <View style={s.table}>
      <View style={s.row}>
        <Text style={[s.mono, s.columnStage]}>{titles[0]}</Text>
        <Text style={[s.mono, s.columnOutcome]}>{titles[1]}</Text>
        <Text style={[s.mono, s.columnStatus]}>{titles[2]}</Text>
      </View>
      {rows.map(([stage, outcome]) => <View style={s.row} key={stage} wrap={false}>
        <Text style={[s.bold, s.columnStage]}>{stage}</Text>
        <Text style={s.columnOutcome}>{outcome}</Text>
        <View style={s.columnStatus}>
          <Svg width={18} height={18} viewBox="0 0 18 18">
            <Rect x={1} y={1} width={16} height={16} fill="none" stroke={color.carbon} strokeWidth={1} />
          </Svg>
        </View>
      </View>)}
    </View>
  </Interior>
}

function Partnership({ copy, model }: { copy: ReturnType<typeof founderCopy>; model: PlanModel }) {
  const [intro, session] = copy.partnership
  const sessionParts = paragraphs(session.body)
  const callToAction = plainCopy(sessionParts.pop()!).slice(1, -1)
  const offer = sessionParts.splice(sessionParts.findIndex((item) => item.includes("Nuvanza First 30")))
  return <Interior company={model.company}>
    <Text style={s.heading}>{copy.partnershipTitle}</Text>
    <Copy text={intro.body} />
    <Text style={[s.solutionTitle, { marginTop: 9 }]} minPresenceAhead={44}>{session.title}</Text>
    <Copy text={sessionParts.join("\n\n")} />
    <View style={s.offer} wrap={false}>
      <Text style={[s.mono, s.label]}>Nuvanza First 30 · Mantenimiento</Text>
      <Copy text={offer.join("\n\n")} />
    </View>
    <View style={s.buttons} wrap={false}>
      <Link style={s.button} src={planBookingUrl(model)}>{callToAction}</Link>
      <Link style={s.secondaryLink} src={model.reportUrl}>Ver mi informe X-Ray</Link>
    </View>
  </Interior>
}

function Back({ copy }: { copy: ReturnType<typeof founderCopy>["mindset"] }) {
  const lines = paragraphs(copy.body)
  const statements = lines.splice(0, 4)
  const ending = lines.splice(0, 3)
  const [, payoff, description, site] = lines
  return <Page size="A4" style={[s.page, s.dark]} wrap={false}>
    <Text style={[s.mono, s.orange, { marginBottom: 48 }]}>{copy.title}</Text>
    {statements.map((item) => <Text key={item} style={s.mindsetLine}>{item}</Text>)}
    <View style={s.backCopy}>
      <Body>{ending[0]}</Body>
      <Body>{ending[1]}</Body>
    </View>
    <Text style={[s.serif, s.backQuote]}>{plainCopy(ending[2])}</Text>
    <View style={s.signature}>
      <Horizon back />
      <Image src={logo} style={[s.logo, { marginTop: 12, marginBottom: 8 }]} />
      <Text style={{ fontWeight: 700 }}>{plainCopy(payoff)}</Text>
      <Text>{description}</Text>
      <Link src="https://www.nuvanza.cl/" style={s.siteLink}>{site}</Link>
    </View>
  </Page>
}

export function PlanDocument({ model }: { model: PlanModel }) {
  const copy = founderCopy()
  const date = new Date(model.generatedAt)
  return <Document title="30 días. Una nueva manera de hacer empresa" author="Nuvanza"
    subject="Plan de acción de Nuvanza X-Ray" language="es" creationDate={date} modificationDate={date}>
    <Cover model={model} copy={copy.cover} />
    <Interior company={model.company}>
      <Text style={s.heading}>{copy.manifesto.title}</Text>
      <View style={s.manifesto}>
        {paragraphs(copy.manifesto.body).slice(0, -1).map((item) => <Body key={item}>{item}</Body>)}
      </View>
      <View style={s.quote} wrap={false}>
        <Text style={[s.serif, s.quoteText]}>{plainCopy(paragraphs(copy.manifesto.body).at(-1)!)}</Text>
      </View>
    </Interior>
    <StartingPoint copy={copy.startingPoint} model={model} />
    {model.firstInitiative && <Initiative initiative={model.firstInitiative} company={model.company} />}
    {copy.weeks.map((week, index) => <WeekPages key={week.label} week={week} index={index} model={model} />)}
    <Roadmap copy={copy.roadmap} company={model.company} />
    <Partnership copy={copy} model={model} />
    <Back copy={copy.mindset} />
  </Document>
}

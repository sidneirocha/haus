import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, ReactElement, TouchEvent } from 'react'
import { createPortal } from 'react-dom'
import { ArrowUpRight, Share2 } from 'lucide-react'
import { CrmRoute } from './crm/CrmApp'

const sitePath = (path: string) => `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`
const assetPath = (path: string) => sitePath(path.startsWith('/assets/') ? path.replace(/\.(?:png|jpe?g)$/i, '.webp') : path)
const contactEndpoint = 'https://script.google.com/macros/s/AKfycbxMvjlSDTsoULPbuTwLVyq3jqyYjm7hEQi5RZzJ4YQ2W0mqmA5nkj1bu8pFU6qXGjlF/exec'
const turnstileSiteKey = '0x4AAAAAAF44qFvYoA1f5L7m'
const createRequestId = () => `haus-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

type TurnstileApi = { render: (container: HTMLElement, options: { sitekey: string; callback: (token: string) => void; 'expired-callback': () => void; 'error-callback': () => void }) => string; reset: (widgetId: string) => void; remove: (widgetId: string) => void }
declare global { interface Window { turnstile?: TurnstileApi } }
const currentPath = () => {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '')
  const pathname = window.location.pathname
  return base && (pathname === base || pathname.startsWith(`${base}/`)) ? pathname.slice(base.length) || '/' : pathname
}
const normalizeSearchText = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR')

type Card = { id: string; image: string; title: string; depth: number; offset: number; active: boolean; imagePosition?: 'top' | 'center' }
type Settings = {
  speed: number; direction: 'left' | 'right'; cardWidth: number; cardHeight: number; gap: number
  perspective: number; flow: boolean; wheel: boolean; dof: boolean; reducedMotion: boolean
}
type CaseStudy = { id: string; image: string; images: string[]; category: string; title: string; description: string; service?: string; browserType?: string; year?: string; status?: string; url?: string; prototype?: string; showCaseLink?: boolean; coverPosition?: 'top' | 'center' | 'bottom' }

const defaultCards: Card[] = [
  { id: '01', image: '/assets/card-07.jpg', title: 'Mana Poke', depth: -30, offset: 0, active: true },
  { id: '02', image: '/assets/card-08.png', title: 'Dona Cervejaria', depth: 80, offset: 100, active: true },
  { id: '03', image: '/assets/cases/centro-oeste/site-02.webp', title: 'Centro Oeste Laticínio', depth: 50, offset: -20, active: true },
  { id: '04', image: '/assets/card-01.jpg', title: 'OS Turbo', depth: -50, offset: 120, active: true },
  { id: '05', image: '/assets/cases/checkin/cover-checkin.webp', title: 'Checkin', depth: -10, offset: 0, active: true },
  { id: '06', image: '/assets/cases/guardasol/cover-guardasol.webp', title: 'Guardasol', depth: -40, offset: -90, active: true },
  { id: '07', image: '/assets/card-05.jpg', title: 'Santa Casa — Processos Seletivos', depth: 40, offset: -70, active: true },
  { id: '08', image: '/assets/cases/criosfera/website-cover.webp', title: 'Missão Criosfera 1', depth: 60, offset: 0, active: true },
  { id: '09', image: '/assets/cases/bfx-website/arrows-cover.webp', title: 'BFX Empresarial', depth: -20, offset: 40, active: true },
  { id: '12', image: '/assets/cases/vivacemare/cover.png', title: 'Vivacemare Investimentos', depth: 25, offset: -30, active: true },
  { id: '13', image: '/assets/cases/behance/torus/home-hero.jpg', title: 'Torus', depth: -30, offset: 20, active: true, imagePosition: 'top' },
  { id: '17', image: '/assets/cases/behance/chocolateria-natal/01.png', title: 'Chocolateria Brasileira', depth: -45, offset: 60, active: true },
  { id: '24', image: '/assets/cases/behance/foco/home-hero.jpg', title: 'Foco', depth: 10, offset: -90, active: true, imagePosition: 'top' },
  { id: '25', image: '/assets/cases/behance/pascoa-chocolateria/01.png', title: 'Chocolateria Brasileira', depth: 40, offset: 5, active: true },
  { id: '29', image: '/assets/cases/criosfera-identidade/01-emblema-gelo.webp', title: 'Missão Criosfera 1', depth: 20, offset: 30, active: true },
]

const defaultSettings: Settings = { speed: 1.5, direction: 'left', cardWidth: 407, cardHeight: 243, gap: 0, perspective: 501, flow: true, wheel: true, dof: true, reducedMotion: false }
const caseStudies: CaseStudy[] = [
  { id: 'vivacemare', image: '/assets/cases/vivacemare/cover.png', images: ['/assets/cases/vivacemare/cover.png', '/assets/cases/vivacemare/01-home.png', '/assets/cases/vivacemare/02-positioning.png', '/assets/cases/vivacemare/03-solutions.png', '/assets/cases/vivacemare/04-identity.png', '/assets/cases/vivacemare/05-team.png', '/assets/cases/vivacemare/06-time.png', '/assets/cases/vivacemare/07-contact.png'], category: 'Website', title: 'Vivacemare Investimentos', description: 'Website institucional para uma assessoria de investimentos que transforma patrimônio em relações de longo prazo, com visão 360° para pessoas físicas, empresas e clientes Private.', service: 'Estratégia digital', year: '2026', status: 'Finalizado', browserType: 'Website', url: 'https://vivaceinvestimentos.com.br/' },
  { id: 'torus', image: '/assets/cases/behance/torus/01.png', images: ['/assets/cases/behance/torus/01.png'], category: 'Interfaces', title: 'Torus', description: 'Design de interface para um website de consultoria digital especializada em alimentos e bebidas, com foco em processos gerenciais, qualidade de vida e gestão do tempo para empreendedores.', service: 'UI / UX', browserType: 'Figma', year: '2023', prototype: 'https://www.figma.com/embed?embed_host=share&url=https%3A%2F%2Fwww.figma.com%2Fproto%2FVyIt8PCzFdtjYUCX97oXnk%2FTorus%3Fpage-id%3D0%253A1%26node-id%3D203%253A321%26viewport%3D408%252C111%252C0.18%26scaling%3Dscale-down-width%26starting-point-node-id%3D203%253A321', showCaseLink: false },
  { id: 'edge', image: '/assets/cases/behance/edge/01.jpg', images: ['/assets/cases/behance/edge/01.jpg'], category: 'Interfaces', title: 'Edge', description: 'Exploração visual de interface web, com foco em navegação, hierarquia visual e apresentação de conteúdo.', service: 'UI / UX', browserType: 'Figma', year: '2023', prototype: 'https://www.figma.com/embed?embed_host=share&url=https%3A%2F%2Fwww.figma.com%2Fproto%2F67bcf6UQgIwDKNJ02b9qF6%2FEDGE%3Fpage-id%3D0%253A1%26node-id%3D704%253A42%26viewport%3D-140%252C201%252C0.09%26scaling%3Dscale-down-width', showCaseLink: false },
  { id: 'saber-gestao', image: '/assets/cases/behance/saber-gestao/01.png', images: ['/assets/cases/behance/saber-gestao/01.png'], category: 'Interfaces', title: 'Saber Gestão', description: 'Protótipo de interface para solução de gestão, com fluxos digitais, organização de informações e navegação orientada a tarefas.', service: 'UI / UX', browserType: 'Figma', year: '2022', prototype: 'https://embed.figma.com/proto/qJIbAh4NrARJLX1ovYgnM6/Saber-Gest%C3%A3o?node-id=203-321&viewport=250%2C-39%2C0.29&scaling=scale-down-width&content-scaling=fixed&starting-point-node-id=203%3A321&page-id=0%3A1&hotspot-hints=0&embed-host=share', showCaseLink: false },
  { id: 'mais-view', image: '/assets/cases/behance/mais-view/01.png', images: ['/assets/cases/behance/mais-view/01.png'], category: 'Interfaces', title: 'Mais View', description: 'Design de interface digital com foco em clareza, leitura de dados e navegação simples e objetiva.', service: 'UI / UX', browserType: 'Figma', year: '2022', prototype: 'https://www.figma.com/embed?embed_host=share&url=https%3A%2F%2Fwww.figma.com%2Fproto%2FgUGr3V2qTluO2ZSyaoO39N%2FMaisView%3Fpage-id%3D0%253A1%26node-id%3D203%253A321%26viewport%3D653%252C89%252C0.06%26scaling%3Dscale-down-width%26starting-point-node-id%3D203%253A321', showCaseLink: false },
  { id: 'chocolateria-natal', image: '/assets/cases/behance/chocolateria-natal/01.png', images: ['/assets/cases/behance/chocolateria-natal/01.png', '/assets/cases/behance/chocolateria-natal/02.png', '/assets/cases/behance/chocolateria-natal/03.png', '/assets/cases/behance/chocolateria-natal/04.png', '/assets/cases/behance/chocolateria-natal/05.png', '/assets/cases/behance/chocolateria-natal/06.png', '/assets/cases/behance/chocolateria-natal/07.png', '/assets/cases/behance/chocolateria-natal/08.png'], category: 'Direção de Arte', title: 'Chocolateria Brasileira', description: 'Sistema de comunicação visual para a campanha de Natal da Chocolateria Brasileira, com embalagens, peças gráficas e aplicações de marca.', year: '2019', showCaseLink: false },
  { id: 'pascoa-chocolateria', image: '/assets/cases/behance/pascoa-chocolateria/01.png', images: ['/assets/cases/behance/pascoa-chocolateria/01.png', '/assets/cases/behance/pascoa-chocolateria/02.png', '/assets/cases/behance/pascoa-chocolateria/03.jpg', '/assets/cases/behance/pascoa-chocolateria/04.jpg', '/assets/cases/behance/pascoa-chocolateria/05.jpg', '/assets/cases/behance/pascoa-chocolateria/06.jpg', '/assets/cases/behance/pascoa-chocolateria/07.jpg', '/assets/cases/behance/pascoa-chocolateria/08.jpg', '/assets/cases/behance/pascoa-chocolateria/09.jpg', '/assets/cases/behance/pascoa-chocolateria/10.jpg', '/assets/cases/behance/pascoa-chocolateria/11.jpg'], category: '3D Packshot', title: 'Chocolateria Brasileira', description: 'Série de embalagens 3D para a campanha de Páscoa da Chocolateria Brasileira, com direção de arte e apresentação de produto.', service: 'Modelo 3D', year: '2019', showCaseLink: false },
  { id: 'geracao-agro', image: '/assets/cases/behance/geracao-agro/01.png', images: ['/assets/cases/behance/geracao-agro/01.png'], category: 'Interfaces', title: 'Geração Agro', description: 'Design de landing page para o setor agro, com interface direta e foco na apresentação de conteúdo.', service: 'UI / UX', browserType: 'Figma', year: '2021', prototype: 'https://www.figma.com/embed?embed_host=share&url=https%3A%2F%2Fwww.figma.com%2Fproto%2FdnmwjvjvZnj9511k5IsYjP%2FGera%25C3%25A7%25C3%25A3o-Agro%3Fpage-id%3D0%253A1%26node-id%3D758%253A226%26viewport%3D242%252C48%252C0.06%26scaling%3Dscale-down-width%26starting-point-node-id%3D758%253A226', showCaseLink: false },
  { id: 'dr-joao-paulo-lira', image: '/assets/cases/behance/dr-joao-paulo-lira/01.png', images: ['/assets/cases/behance/dr-joao-paulo-lira/01.png'], category: 'Interfaces', title: 'Dr. João Paulo Lira', description: 'Design de landing page institucional para apresentar o profissional, seus diferenciais e a jornada de contato com o paciente.', service: 'UI / UX', year: '2021', showCaseLink: false, coverPosition: 'top' },
  { id: 'natuee', image: '/assets/cases/behance/natuee/01.jpg', images: ['/assets/cases/behance/natuee/01.jpg'], category: 'Interfaces', title: 'Natuee', description: 'Design de interface para clínica, apresentando especialidades, acolhimento e cuidado integrado.', service: 'UI / UX', browserType: 'Figma', year: '2022', prototype: 'https://www.figma.com/embed?embed_host=share&url=https%3A%2F%2Fwww.figma.com%2Fproto%2FatG4W7symTkmOqVBHRsrph%2FCl%25C3%25ADnica-Natuee%3Fpage-id%3D1%253A2%26node-id%3D417%253A356%26viewport%3D242%252C48%252C0.06%26scaling%3Dscale-down-width%26starting-point-node-id%3D417%253A356', showCaseLink: false },
  { id: 'prpay', image: '/assets/cases/behance/prpay/01.jpg', images: ['/assets/cases/behance/prpay/01.jpg', '/assets/cases/behance/prpay/02.jpg'], category: 'Interfaces', title: 'PrPay', description: 'Design de interface para página de solução financeira, com hierarquia de informação, confiança e chamadas para ação.', service: 'UI / UX', browserType: 'Figma', year: '2021', prototype: 'https://www.figma.com/embed?embed_host=share&url=https%3A%2F%2Fwww.figma.com%2Fproto%2Fc8IDJO1KVMrolHychrFmi5%2FPRPAY%3Fpage-id%3D0%253A1%26node-id%3D1%253A5%26viewport%3D241%252C48%252C0.06%26scaling%3Dscale-down-width', showCaseLink: false, coverPosition: 'top' },
  { id: 'dr-guilherme-minikowski', image: '/assets/cases/behance/dr-guilherme-minikowski/01.png', images: ['/assets/cases/behance/dr-guilherme-minikowski/01.png'], category: 'Interfaces', title: 'Dr. Guilherme Minikowski', description: 'Design de landing page institucional para comunicar especialidade, credibilidade e caminhos de contato.', service: 'UI / UX', year: '2021', showCaseLink: false, coverPosition: 'top' },
  { id: 'braga-solucoes', image: '/assets/cases/behance/braga-solucoes/01.jpg', images: ['/assets/cases/behance/braga-solucoes/01.jpg'], category: 'Interfaces', title: 'Braga Soluções', description: 'Design de landing page para apresentar soluções em TI, com foco em conversão e clareza visual.', service: 'UI / UX', year: '2021', showCaseLink: false, coverPosition: 'top' },
  { id: 'foco', image: '/assets/cases/behance/foco/01.jpg', images: ['/assets/cases/behance/foco/01.jpg'], category: 'Interfaces', title: 'Foco', description: 'Design de landing page com direção visual, narrativa de conteúdo e interface pensada para web.', service: 'UI / UX', browserType: 'Figma', year: '2021', prototype: 'https://embed.figma.com/proto/ZAMXT0TryfhpfXtuZFNtLi/FOCO?node-id=758-226&scaling=scale-down-width&content-scaling=fixed&page-id=0%3A1&embed-host=share', showCaseLink: false },
  { id: 'centro-oeste', image: '/assets/cases/centro-oeste/site-02.webp', images: ['/assets/cases/centro-oeste/ui-00.png', '/assets/cases/centro-oeste/ui-01.png', '/assets/cases/centro-oeste/ui-02.png', '/assets/cases/centro-oeste/ui-03.png', '/assets/cases/centro-oeste/ui-04.png', '/assets/cases/centro-oeste/ui-05.png', '/assets/cases/centro-oeste/ui-06.png'], category: 'Website', title: 'Centro Oeste Laticínio', description: 'Fundada em 1993, em Campolândia, Goiás, a Centro Oeste Laticínios começou produzindo queijos de alta qualidade e expandiu sua operação com uma moderna fábrica em Piranhas.', browserType: 'Website', year: '2025', status: 'Finalizado', url: 'https://centrooestelaticinios.com.br/' },
  { id: 'mana-poke', image: '/assets/card-01.jpg', images: ['/assets/cases/mana-poke-updated/01.png', '/assets/cases/mana-poke-updated/02.png', '/assets/cases/mana-poke-updated/03.png', '/assets/cases/mana-poke-updated/04.png', '/assets/cases/mana-poke-updated/05.png', '/assets/cases/mana-poke-updated/06.png', '/assets/cases/mana-poke-updated/07.png', '/assets/cases/mana-poke-updated/08.png', '/assets/cases/mana-poke-updated/09.png', '/assets/cases/mana-poke-updated/10.png', '/assets/cases/mana-poke-updated/11.png'], category: 'Interfaces', title: 'Mana Poke', description: 'Em colaboração com a Barbas.digital, desenvolvemos um layout para a página dos franqueados da Mana Poke, com acesso simples a informações e recursos essenciais para suas operações.', service: 'UI / UX', year: '2023', showCaseLink: false },
  { id: 'dona', image: '/assets/card-02.png', images: ['/assets/cases/dona/01.png', '/assets/cases/dona/03.png'], category: '3D Packshot', title: 'Dona Cervejaria', description: 'Packshots 3D para os novos lançamentos da cervejaria, com atenção especial ao nível de detalhe necessário para representar cada material.', service: 'Modelo 3D', year: '2018', url: 'https://cervejariadona.com.br/' },
  { id: 'os-turbo', image: '/assets/card-04.png', images: ['/assets/cases/os-turbo/ui-01.png', '/assets/cases/os-turbo/ui-02.png', '/assets/cases/os-turbo/ui-03.png', '/assets/cases/os-turbo/ui-04.png', '/assets/cases/os-turbo/ui-05.png'], category: 'Website', title: 'OS Turbo', description: 'Sistema de gestão para oficinas que centraliza ordens de serviço, orçamentos, catálogo, checklist fotográfico, WhatsApp e relatórios financeiros.', browserType: 'SaaS', year: '2025', url: 'https://app.osturbo.com.br/' },
  { id: 'checkin', image: '/assets/cases/checkin/cover-checkin.webp', images: ['/assets/cases/checkin/cover-checkin.webp', '/assets/cases/checkin/original-01.png', '/assets/cases/checkin/original-02.png', '/assets/cases/checkin/original-03.png', '/assets/cases/checkin/original-04.png'], category: 'Website', title: 'Checkin', description: 'Plataforma para administrar aluguéis de temporada do contrato ao check-in, com contratos digitais, portal do hóspede, gestão de imóveis, assinaturas e relatórios.', browserType: 'SaaS', year: '2025', url: 'https://app.checkinlitoral.com.br/' },
  { id: 'guardasol', image: '/assets/cases/guardasol/cover-guardasol.webp', images: ['/assets/cases/guardasol/cover-guardasol.webp', '/assets/cases/guardasol/ui-01.png', '/assets/cases/guardasol/ui-02.png', '/assets/cases/guardasol/ui-03.png', '/assets/cases/guardasol/ui-04.png', '/assets/cases/guardasol/ui-05.png', '/assets/cases/guardasol/ui-06.png', '/assets/cases/guardasol/ui-07.png'], category: 'Website', title: 'Guardasol', description: 'Sistema para operações de praia que centraliza pedidos, cardápio, estoque, guarda-sóis e a conta do cliente em um único painel.', browserType: 'SaaS', year: '2025' },
  { id: 'santa-casa', image: '/assets/card-07.jpg', images: ['/assets/cases/santa-casa/ui-01.png', '/assets/cases/santa-casa/ui-02.png', '/assets/cases/santa-casa/ui-03.png', '/assets/cases/santa-casa/ui-04.png', '/assets/cases/santa-casa/ui-05.png', '/assets/cases/santa-casa/ui-06.png', '/assets/cases/santa-casa/ui-07.png'], category: 'Website', title: 'Santa Casa — Processos Seletivos', description: 'Sistema de Gestão de Processos Seletivos com Agente Recrutador de IA.', browserType: 'SaaS', year: '2026', url: 'https://seletivoscsbc.com.br/' },
  { id: 'criosfera', image: '/assets/cases/criosfera/website-cover.webp', images: ['/assets/cases/criosfera/website-cover.webp', '/assets/cases/criosfera/ui-01.png', '/assets/cases/criosfera/ui-02.png', '/assets/cases/criosfera/ui-03.png', '/assets/cases/criosfera/ui-04.png', '/assets/cases/criosfera/ui-05.png', '/assets/cases/criosfera/ui-06.png'], category: 'Website', title: 'Missão Criosfera 1', description: 'Website para o primeiro laboratório remoto e autônomo de pesquisas do Brasil no centro da Antártica, coordenado pela UERJ/LARAMG com apoio de instituições científicas nacionais.', browserType: 'Website', year: '2025', url: 'https://crio1missao25.com.br/' },
  { id: 'criosfera-identidade', image: '/assets/cases/criosfera-identidade/01-emblema-gelo.webp', images: ['/assets/cases/criosfera-identidade/01-emblema-gelo.webp', '/assets/cases/criosfera-identidade/02-caixa.webp', '/assets/cases/criosfera-identidade/03-caderno.webp', '/assets/cases/criosfera-identidade/04-garrafas.webp', '/assets/cases/criosfera-identidade/05-camiseta.webp', '/assets/cases/criosfera-identidade/07-uniforme.webp', '/assets/cases/criosfera-identidade/08-colete.webp', '/assets/cases/criosfera-identidade/09-bone.webp', '/assets/cases/criosfera-identidade/10-gorro.webp'], category: 'Direção de Arte', title: 'Missão Criosfera 1', description: 'Sistema visual para a missão científica Criosfera 1, o primeiro laboratório remoto e autônomo de pesquisas do Brasil no centro da Antártica. O emblema reúne referências à pesquisa e ao continente gelado, aplicado em peças e equipamentos da expedição 2025/26.', year: '2025/26', showCaseLink: false },
  { id: 'bfx-website', image: '/assets/cases/bfx-website/arrows-cover.webp', images: ['/assets/cases/bfx-website/landing-full.webp'], category: 'Website', title: 'BFX Empresarial', description: 'Website institucional para uma empresa de manutenção e gestão predial, com foco em prevenção, controle, desempenho e atendimento técnico.', browserType: 'Website', year: '2026', url: 'https://bfxempresarial.com.br/', coverPosition: 'top' },
]
const caseFilterGroups = [
  { id: 'web', label: 'Website', categories: ['Website'] },
  { id: 'interfaces', label: 'Interfaces', categories: ['Interfaces'] },
  { id: 'brand', label: 'Direção de Arte', categories: ['Direção de Arte'] },
  { id: '3d', label: '3D Packshot', categories: ['3D Packshot'] },
] as const
const caseAnchorByCard: Record<string, string> = { '01': 'mana-poke', '02': 'dona', '03': 'centro-oeste', '04': 'os-turbo', '05': 'checkin', '06': 'guardasol', '07': 'santa-casa', '08': 'criosfera', '09': 'bfx-website', '12': 'vivacemare', '13': 'torus', '14': 'edge', '15': 'saber-gestao', '16': 'mais-view', '17': 'chocolateria-natal', '18': 'geracao-agro', '19': 'dr-joao-paulo-lira', '20': 'natuee', '21': 'prpay', '23': 'braga-solucoes', '24': 'foco', '25': 'pascoa-chocolateria', '29': 'criosfera-identidade' }
const load = <T,>(key: string, fallback: T): T => { try { return JSON.parse(localStorage.getItem(key) || '') as T } catch { return fallback } }
const loadCards = () => {
  const saved = load<Card[]>('haus-cards', [])
  return defaultCards.map(card => {
    const stored = saved.find(item => item.id === card.id)
    return stored ? { ...card, depth: stored.depth, offset: stored.offset, active: stored.active } : card
  })
}

function Logo() {
  const logos = ['haus.art', 'haus.tech']
  const [logoIndex, setLogoIndex] = useState(0)
  const [typedLogo, setTypedLogo] = useState('')
  useEffect(() => {
    const fullLogo = logos[logoIndex]
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setTypedLogo(logos[0]); return }
    let index = 0
    let deleting = false
    let timer: number
    setTypedLogo('')
    const tick = () => {
      if (deleting) {
        index -= 1
        setTypedLogo(fullLogo.slice(0, index))
        if (index === 0) { setLogoIndex(current => (current + 1) % logos.length); return }
      } else {
        index += 1
        setTypedLogo(fullLogo.slice(0, index))
        if (index === fullLogo.length) deleting = true
      }
      timer = window.setTimeout(tick, index === fullLogo.length ? 1300 : deleting ? 75 : 135)
    }
    timer = window.setTimeout(tick, 700)
    return () => window.clearTimeout(timer)
  }, [logoIndex])
  return <a className="logo" href={sitePath('/')} aria-label="Haus início">
    <span className="logo-word" aria-live="polite">{typedLogo}<span className="logo-mark" aria-hidden="true" /></span>
  </a>
}

function Nav() {
  const path = currentPath().replace(/\/$/, '') || '/'
  const links = [['/', 'Home'], ['/sobre', 'Sobre'], ['/cases', 'Cases'], ['/contato', 'Contato']] as const
  return <nav className="nav" aria-label="Navegação principal">
    {links.map(([href, label]) => <a href={sitePath(href)} aria-current={path === href ? 'page' : undefined} key={href}><span aria-hidden="true">{label}</span><span>{label}</span><span aria-hidden="true">{label}</span></a>)}
  </nav>
}

function SiteHeader() {
  const [isScrolled, setIsScrolled] = useState(false)
  useEffect(() => {
    const update = () => setIsScrolled(window.scrollY > 12)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])
  return <header className={`site-header ${isScrolled ? 'is-scrolled' : ''}`}><Logo /><Nav /></header>
}

function HomeDisplay() {
  const words = ['ficam.', 'conectam.', 'crescem.']
  const [activeWord, setActiveWord] = useState(0)
  useEffect(() => {
    const timer = window.setInterval(() => setActiveWord(word => (word + 1) % words.length), 2800)
    return () => window.clearInterval(timer)
  }, [])
  return <section className="home-display" aria-label="Manifesto da Haus">
    <p className="eyebrow">Estratégia · Forma · Presença</p>
    <h1><span>Marcas em movimento.</span><br /><span className="home-display-muted">Ideias que <span className="home-display-word" key={words[activeWord]}>{words[activeWord]}</span></span></h1>
  </section>
}

function Grid() {
  const gridRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const grid = gridRef.current
    const canvas = canvasRef.current
    if (!grid || !canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches || window.matchMedia('(pointer: coarse)').matches) return
    const context = canvas.getContext('2d')
    if (!context) return
    const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2, targetX: window.innerWidth / 2, targetY: window.innerHeight / 2, active: false }
    let width = 0
    let height = 0
    let frame = 0
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * ratio)
      canvas.height = Math.floor(height * ratio)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    const draw = (time: number) => {
      pointer.x += (pointer.targetX - pointer.x) * .08
      pointer.y += (pointer.targetY - pointer.y) * .08
      context.clearRect(0, 0, width, height)
      if (pointer.active) {
        const spacing = 20
        const step = 16
        const radius = 260
        const amplitude = 18
        const displace = (x: number, y: number) => {
          const dx = x - pointer.x
          const dy = y - pointer.y
          const distance = Math.sqrt(dx * dx + dy * dy)
          const influence = Math.max(0, 1 - distance / radius)
          if (influence <= 0) return { x, y, influence: 0 }
          const wave = Math.sin(distance * .055 - time * .004) * influence
          const push = wave * amplitude * influence
          const nx = distance ? dx / distance : 0
          const ny = distance ? dy / distance : 0
          return { x: x + nx * push, y: y + ny * push, influence }
        }
        const drawSegment = (x1: number, y1: number, x2: number, y2: number) => {
          const start = displace(x1, y1)
          const end = displace(x2, y2)
          const influence = Math.max(start.influence, end.influence)
          if (influence <= 0) return
          context.strokeStyle = `rgba(15, 219, 104, ${.12 + influence * .28})`
          context.beginPath()
          context.moveTo(start.x, start.y)
          context.lineTo(end.x, end.y)
          context.stroke()
        }
        context.lineWidth = 1
        for (let x = 0; x <= width; x += spacing) for (let y = 0; y < height; y += step) drawSegment(x, y, x, Math.min(y + step, height))
        for (let y = 0; y <= height; y += spacing) for (let x = 0; x < width; x += step) drawSegment(x, y, Math.min(x + step, width), y)
      }
      frame = window.requestAnimationFrame(draw)
    }
    const move = (event: PointerEvent) => {
      pointer.targetX = event.clientX
      pointer.targetY = event.clientY
      pointer.active = true
      grid.style.setProperty('--grid-x', `${event.clientX}px`)
      grid.style.setProperty('--grid-y', `${event.clientY}px`)
      grid.style.setProperty('--grid-glow', '1')
    }
    const leave = () => { pointer.active = false; grid.style.setProperty('--grid-glow', '0') }
    resize()
    frame = window.requestAnimationFrame(draw)
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerleave', leave)
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener('resize', resize); window.removeEventListener('pointermove', move); window.removeEventListener('pointerleave', leave) }
  }, [])
  return <div ref={gridRef} className="grid" aria-hidden="true"><canvas ref={canvasRef} className="grid-liquid" /></div>
}

function PageTransition() {
  const columns = typeof window === 'undefined' ? 80 : Math.ceil(window.innerWidth / 20) + 2
  const rows = typeof window === 'undefined' ? 50 : Math.ceil(window.innerHeight / 20) + 2
  const cubeColumns = Array.from({ length: columns }, (_, column) => <div className="transition-column" key={column} style={{ '--column': column } as CSSProperties}>
    {Array.from({ length: rows }, (_, row) => <i className="transition-cube" key={row} />)}
  </div>)
  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) return
    const handleClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest('a') : null
      const href = target?.getAttribute('href')
      if (!href || !href.startsWith('/') || href.startsWith('//')) return
      const destination = new URL(href, window.location.href)
      if (destination.origin !== window.location.origin || destination.pathname === window.location.pathname) return
      event.preventDefault()
      document.documentElement.classList.add('page-is-leaving')
      window.setTimeout(() => { window.location.assign(destination.href) }, 420)
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [])
  return <div className="page-transition" aria-hidden="true"><div className="transition-cubes">{cubeColumns}</div></div>
}

function ParallaxMarquee({ cards, settings }: { cards: Card[]; settings: Settings }) {
  const active = cards.filter(c => c.active)
  const track = useRef<HTMLDivElement>(null)
  const animationFrame = useRef<number>(0)
  const state = useRef({ x: 0, last: 0, pressed: false, dragging: false, moved: false, start: 0, origin: 0, pointerId: -1, captureTarget: null as HTMLElement | null, velocity: 0, lastPointerX: 0, lastPointerTime: 0 })
  const [hover, setHover] = useState<string | null>(null)
  const prefersReduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const animate = useCallback((time: number) => {
    const s = state.current
    const dt = Math.min(32, time - s.last || 16); s.last = time
    if (!s.dragging && Math.abs(s.velocity) > 0.08) {
      s.x += s.velocity * dt
      s.velocity *= Math.pow(0.92, dt / 16)
    } else {
      s.velocity = 0
      if (!s.dragging && !hover && !prefersReduced && !settings.reducedMotion) s.x += (settings.direction === 'left' ? -1 : 1) * settings.speed * dt * 0.05
    }
    if (track.current) {
      const oneSet = (settings.cardWidth + settings.gap) * active.length
      let x = s.x % oneSet; if (x > 0) x -= oneSet
      track.current.style.transform = `translate3d(${x}px,-50%,0)`
    }
    animationFrame.current = requestAnimationFrame(animate)
  }, [active.length, hover, prefersReduced, settings])
  useEffect(() => {
    animationFrame.current = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(animationFrame.current)
  }, [animate])
  useEffect(() => { const onWheel = (e: WheelEvent) => { if (settings.wheel) state.current.x -= e.deltaY * 0.35 }; window.addEventListener('wheel', onWheel, { passive: true }); return () => window.removeEventListener('wheel', onWheel) }, [settings.wheel])
  const pointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const s = state.current
    s.pressed = true; s.dragging = true; s.moved = false; s.velocity = 0; s.pointerId = e.pointerId; s.start = e.clientX; s.origin = s.x; s.lastPointerX = e.clientX; s.lastPointerTime = e.timeStamp
    s.captureTarget = e.target instanceof Element ? (e.target.closest('a.project-card') as HTMLElement | null) ?? e.currentTarget as HTMLElement : e.currentTarget as HTMLElement
  }
  const pointerMove = (e: React.PointerEvent) => {
    const s = state.current
    if (!s.pressed || s.pointerId !== e.pointerId) return
    const delta = e.clientX - s.start
    if (Math.abs(delta) > 7) {
      s.moved = true
      if (s.captureTarget && !s.captureTarget.hasPointerCapture(e.pointerId)) s.captureTarget.setPointerCapture(e.pointerId)
    }
    if (s.moved) {
      const elapsed = Math.max(1, e.timeStamp - s.lastPointerTime)
      s.velocity = (e.clientX - s.lastPointerX) / elapsed
      s.x = s.origin + delta
    }
    s.lastPointerX = e.clientX
    s.lastPointerTime = e.timeStamp
  }
  const pointerUp = (e: React.PointerEvent) => {
    const s = state.current
    if (s.pointerId === e.pointerId && s.dragging && s.captureTarget?.hasPointerCapture(e.pointerId)) s.captureTarget.releasePointerCapture(e.pointerId)
    s.pressed = false
    s.dragging = false
    s.captureTarget = null
  }
  const openCard = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (state.current.moved) {
      event.preventDefault()
      event.stopPropagation()
      state.current.moved = false
    }
  }
  const repeated = [...active, ...active]
  return <section className="marquee" style={{ perspective: settings.perspective }} aria-label="Projetos em destaque" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}>
    <div className="fade fade-left" /><div className="fade fade-right" />
    <div className="track" ref={track}>
      {repeated.map((card, i) => {
        const cardKey = `${card.id}-${i}`
        const isHovered = hover === cardKey
        const project = caseStudies.find(item => item.id === caseAnchorByCard[card.id])
        const description = project?.description ?? ''
        const zoomQuery = project && project.images.length === 1 && !project.prototype ? '?zoom=1' : ''
        return <a className={`project-card ${isHovered ? 'is-hovered' : ''}`} href={`${sitePath('/cases')}${zoomQuery}#case-${caseAnchorByCard[card.id]}`} aria-label={`Abrir case ${card.title}${description ? `: ${description}` : ''}`} key={cardKey} style={{ width: settings.cardWidth, height: settings.cardHeight, marginRight: settings.gap, zIndex: isHovered ? 1000 : card.depth + 100, transform: `translateY(${settings.flow ? card.offset + Math.sin(i * 1.3) * 8 : card.offset}px) translateZ(${card.depth}px)`, filter: isHovered ? 'none' : settings.dof ? `blur(${Math.min(3, Math.abs(card.depth) / 80)}px)` : undefined }} onClick={openCard} onMouseEnter={() => setHover(cardKey)} onMouseLeave={() => setHover(null)}>
          <img src={assetPath(card.image)} alt="" loading="lazy" decoding="async" style={{ objectPosition: card.imagePosition === 'top' ? 'center top' : 'center' }} draggable="false" />
          <span className="card-caption" aria-hidden="true">
            <strong>{card.title}</strong>
            <span className="card-caption-link">Explorar case <ArrowUpRight className="diagonal-arrow" size={15} strokeWidth={1.8} aria-hidden="true" /></span>
          </span>
        </a>
      })}
    </div>
  </section>
}

function FloatingActions() {
  const [showTop, setShowTop] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => {
    const update = () => setShowTop(window.scrollY > 520)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])
  const sendMessage = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const text = message.trim() || 'Olá! Gostaria de falar sobre um projeto.'
    window.open(`https://wa.me/5513981257487?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer')
  }
  return <div className="floating-actions">
    <div className={`whatsapp-widget ${isOpen ? 'is-open' : ''}`}>
      <form className="whatsapp-panel" onSubmit={sendMessage} aria-label="Enviar mensagem pelo WhatsApp">
        <strong>Fale com a Haus</strong>
        <label htmlFor="whatsapp-message">Como podemos ajudar?</label>
        <textarea id="whatsapp-message" value={message} onChange={event => setMessage(event.target.value)} placeholder="Escreva sua pergunta..." rows={3} />
        <button type="submit">Enviar pelo WhatsApp <ArrowUpRight className="diagonal-arrow" size={16} strokeWidth={1.8} aria-hidden="true" /></button>
      </form>
      <button className="whatsapp-float" type="button" onClick={() => setIsOpen(open => !open)} aria-expanded={isOpen} aria-controls="whatsapp-message" aria-label={isOpen ? 'Fechar WhatsApp' : 'Falar com a Haus pelo WhatsApp'}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 3.5A11.8 11.8 0 0 0 12.1 0C5.6 0 .3 5.3.3 11.8c0 2.1.6 4.1 1.6 5.8L.2 24l6.6-1.7a11.8 11.8 0 0 0 5.3 1.3h.1c6.5 0 11.8-5.3 11.8-11.8 0-3.2-1.3-6.1-3.5-8.3ZM12.1 21.5c-1.7 0-3.4-.5-4.8-1.3l-.3-.2-3.9 1 1-3.8-.2-.4a9.7 9.7 0 1 1 8.2 4.7Zm5.3-7.2c-.3-.2-1.8-.9-2-.9-.3-.1-.5-.2-.7.2-.2.3-.8.9-1 .9-.2.1-.4.1-.7 0-.3-.2-1.2-.4-2.2-1.3-.8-.7-1.3-1.5-1.5-1.8-.2-.3 0-.5.2-.7l.5-.6c.2-.2.2-.4.3-.6.1-.2 0-.4 0-.6-.1-.2-.7-1.7-.9-2.3-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.1 1-1.1 2.5s1.1 2.9 1.3 3.1c.2.2 2.2 3.4 5.4 4.8.8.3 1.4.5 1.9.7.8.2 1.5.2 2 .1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.1-1.4 0-.2-.2-.3-.5-.4Z" /></svg>
      </button>
    </div>
    <button className={`back-to-top ${showTop ? 'is-visible' : ''}`} type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Voltar para o topo">↑</button>
  </div>
}

function Footer() { return <footer><a href="mailto:contato@haus.art.br">contato@haus.art.br</a><a href="https://www.instagram.com/haus.art.br" target="_blank" rel="noreferrer">Insta</a></footer> }

const caseBrandLogos = [
  { file: 'edge-white.png', name: 'Edge' },
  { file: 'saber-gestao-source.png', name: 'Saber Gestão', treatment: 'dark' },
  { file: 'mais-view-source.png', name: 'Mais View', treatment: 'dark' },
  { file: 'foco-source.png', name: 'Foco', treatment: 'dark' },
  { file: 'dona-cervejaria-source.png', name: 'Dona Cervejaria', treatment: 'alpha' },
  { file: 'vivacemare.png', name: 'Vivacemare Investimentos' },
  { file: 'torus.png', name: 'Torus' },
  { file: 'mana-poke.png', name: 'Mana Poke' },
  { file: 'os-turbo-capsule.png', name: 'OS Turbo', treatment: 'capsule' },
  { file: 'criosfera-negative.png', name: 'Criosfera I' },
  { file: 'centro-oeste-white.png', name: 'Centro Oeste Laticínios' },
  { file: 'checkin.png', name: 'Checkin' },
  { file: 'guardasol-white.svg', name: 'Guardasol' },
  { file: 'santa-casa.png', name: 'Santa Casa de São Bernardo do Campo' },
]

function CaseBrandGrid() {
  const trackRef = useRef<HTMLDivElement>(null)
  const offsetRef = useRef(0)
  const dragRef = useRef<{ x: number; offset: number; pointerId: number } | null>(null)
  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let previousTime = 0
    const animate = (time: number) => {
      if (!previousTime) previousTime = time
      const delta = Math.min(40, time - previousTime)
      previousTime = time
      if (window.matchMedia('(max-width: 809px)').matches && !reducedMotion.matches && !dragRef.current) {
        const loopWidth = track.scrollWidth / 2
        if (loopWidth > 0) {
          offsetRef.current = (offsetRef.current + delta * 0.022) % loopWidth
          track.style.transform = `translate3d(${-offsetRef.current}px, 0, 0)`
        }
      }
      frame = window.requestAnimationFrame(animate)
    }
    frame = window.requestAnimationFrame(animate)
    return () => window.cancelAnimationFrame(frame)
  }, [])

  const startDrag = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    dragRef.current = { x: event.clientX, offset: offsetRef.current, pointerId: event.pointerId }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const moveDrag = (event: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current
    const track = trackRef.current
    if (!drag || !track || drag.pointerId !== event.pointerId || !window.matchMedia('(max-width: 809px)').matches) return
    const loopWidth = track.scrollWidth / 2
    if (loopWidth <= 0) return
    offsetRef.current = ((drag.offset + drag.x - event.clientX) % loopWidth + loopWidth) % loopWidth
    track.style.transform = `translate3d(${-offsetRef.current}px, 0, 0)`
  }
  const endDrag = (event: React.PointerEvent<HTMLElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return
    dragRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }

  return <section className="case-brand-grid" aria-label="Marcas do portfólio" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
    <svg className="case-brand-filters" aria-hidden="true" focusable="false">
      <defs>
        <filter id="case-logo-white-dark" colorInterpolationFilters="sRGB">
          <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  .2126 .7152 .0722 0 0" />
          <feComponentTransfer><feFuncA type="table" tableValues="0 0 0 0 0 .2 .65 1 1" /></feComponentTransfer>
        </filter>
        <filter id="case-logo-white-alpha" colorInterpolationFilters="sRGB">
          <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0" />
        </filter>
        <filter id="case-logo-white-capsule" colorInterpolationFilters="sRGB" x="-5%" y="-20%" width="110%" height="140%">
          <feMorphology in="SourceAlpha" operator="erode" radius="1" result="capsuleInner" />
          <feComposite in="SourceAlpha" in2="capsuleInner" operator="out" result="capsuleOutline" />
          <feColorMatrix in="SourceGraphic" result="logoLetters" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  .2126 .7152 .0722 0 0" />
          <feComponentTransfer in="logoLetters" result="letterMask"><feFuncA type="table" tableValues="0 0 0 0 0 .2 .65 1 1" /></feComponentTransfer>
          <feComposite in="letterMask" in2="capsuleOutline" operator="over" result="whiteLogoMask" />
          <feFlood floodColor="#fff" result="whiteFill" />
          <feComposite in="whiteFill" in2="whiteLogoMask" operator="in" />
        </filter>
      </defs>
    </svg>
    <div ref={trackRef} className="case-brand-track">
      {[...caseBrandLogos, ...caseBrandLogos].map((logo, index) => <img key={`${logo.file}-${index}`} style={{ animationDelay: `${index % caseBrandLogos.length * 45}ms`, filter: logo.treatment ? `url(#case-logo-white-${logo.treatment})` : undefined }} src={sitePath(`/assets/client-logos/${logo.file}`)} alt={`Logo ${logo.name}`} aria-hidden={index >= caseBrandLogos.length || undefined} loading="lazy" decoding="async" draggable="false" />)}
    </div>
  </section>
}

function Home({ cards, settings }: { cards: Card[]; settings: Settings }) { return <main className="page"><Grid /><SiteHeader /><HomeDisplay /><ParallaxMarquee cards={cards} settings={settings} /><Footer /></main> }

function CaseShareLink({ project }: { project: CaseStudy }) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle')
  const shareCase = async () => {
    const url = new URL(sitePath('/cases'), window.location.origin)
    url.hash = `case-${project.id}`
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url.toString())
        setCopyState('copied')
      } else {
        const input = document.createElement('textarea')
        input.value = url.toString()
        input.style.position = 'fixed'
        input.style.opacity = '0'
        document.body.append(input)
        input.select()
        const copied = document.execCommand('copy')
        input.remove()
        if (!copied) throw new Error('Clipboard indisponível')
        setCopyState('copied')
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setCopyState('error')
    }
    window.setTimeout(() => setCopyState('idle'), 2200)
  }
  return <button className="case-link case-share-link" type="button" onClick={shareCase} aria-live="polite">{copyState === 'copied' ? 'Link copiado' : copyState === 'error' ? 'Falha ao compartilhar' : 'Compartilhar'} <Share2 className="case-share-icon" size={17} strokeWidth={1.8} aria-hidden="true" /></button>
}

function Cases() {
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedGroups, setSelectedGroups] = useState<string[]>([])
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1)
  const matchingProjects = useMemo(() => {
    const query = normalizeSearchText(searchTerm.trim())
    return caseStudies.filter(project => {
      const matchesCategory = selectedGroups.length === 0 || selectedGroups.some(groupId => {
        const group = caseFilterGroups.find(item => item.id === groupId)
        return group?.categories.some(category => category === project.category) ?? false
      })
      const matchesQuery = !query || normalizeSearchText([
        project.title,
        project.category,
        project.description,
        project.service || '',
        project.year || '',
        project.browserType || '',
      ].join(' ')).includes(query)
      return matchesCategory && matchesQuery
    })
  }, [searchTerm, selectedGroups])
  const suggestions = matchingProjects.slice(0, 6)
  const selectSuggestion = (project: CaseStudy) => {
    setSearchTerm(project.title)
    setIsSearchOpen(false)
    window.requestAnimationFrame(() => document.getElementById(`case-${project.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
  }
  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') { setIsSearchOpen(false); return }
    if (event.key === 'ArrowDown' && suggestions.length) {
      event.preventDefault()
      setIsSearchOpen(true)
      setActiveSuggestionIndex(index => (index + 1) % suggestions.length)
    }
    if (event.key === 'ArrowUp' && suggestions.length) {
      event.preventDefault()
      setIsSearchOpen(true)
      setActiveSuggestionIndex(index => index <= 0 ? suggestions.length - 1 : index - 1)
    }
    if (event.key === 'Enter' && isSearchOpen && suggestions.length) {
      event.preventDefault()
      selectSuggestion(suggestions[activeSuggestionIndex] || suggestions[0])
    }
  }

  useEffect(() => {
    const hash = window.location.hash.slice(1)
    if (!hash) return
    const frame = window.requestAnimationFrame(() => {
      window.setTimeout(() => document.getElementById(decodeURIComponent(hash))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [])
  useEffect(() => {
    const items = Array.from(document.querySelectorAll<HTMLElement>('.case-item'))
    if (!('IntersectionObserver' in window)) {
      items.forEach(item => item.classList.add('is-visible'))
      return
    }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return
        entry.target.classList.add('is-visible')
        observer.unobserve(entry.target)
      })
    }, { threshold: .16, rootMargin: '0px 0px -8% 0px' })
    items.forEach(item => observer.observe(item))
    return () => observer.disconnect()
  }, [matchingProjects])
  return <main className="cases-page">
    <Grid />
    <SiteHeader />
    <section className="cases-intro">
      <p className="eyebrow">Haus / Cases</p>
      <h1><span className="display-line">Ideias que</span><br /><span className="display-line display-line-muted">ganham forma.</span></h1>
      <p className="cases-lede">Criamos identidades, experiências e histórias para marcas que querem deixar uma impressão real.</p>
    </section>
    <CaseBrandGrid />
    <div className="cases-search">
      <div className="cases-search-control">
        <div className="cases-search-field">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.3 4.3" /></svg>
          <input id="cases-search-input" type="search" aria-label="Buscar projetos" aria-controls="cases-search-suggestions" aria-expanded={Boolean(searchTerm.trim() && isSearchOpen)} aria-activedescendant={isSearchOpen && searchTerm.trim() && suggestions[activeSuggestionIndex] ? `case-suggestion-${suggestions[activeSuggestionIndex].id}` : undefined} value={searchTerm} onChange={event => { setSearchTerm(event.target.value); setActiveSuggestionIndex(-1); setIsSearchOpen(true) }} onFocus={() => { if (searchTerm.trim()) setIsSearchOpen(true) }} onBlur={() => setIsSearchOpen(false)} onKeyDown={handleSearchKeyDown} placeholder="Buscar projetos, serviços..." autoComplete="off" />
          {searchTerm && <button type="button" onMouseDown={event => event.preventDefault()} onClick={() => { setSearchTerm(''); setActiveSuggestionIndex(-1); setIsSearchOpen(false) }} aria-label="Limpar pesquisa">×</button>}
        </div>
        {searchTerm.trim() && isSearchOpen && <div className="cases-search-dropdown" id="cases-search-suggestions" role={suggestions.length ? 'listbox' : 'status'} aria-label="Sugestões de projetos">
          {suggestions.length ? suggestions.map((project, index) => <button type="button" role="option" aria-selected={activeSuggestionIndex === index} className={activeSuggestionIndex === index ? 'is-active' : ''} id={`case-suggestion-${project.id}`} key={project.id} onMouseDown={event => event.preventDefault()} onMouseEnter={() => setActiveSuggestionIndex(index)} onClick={() => selectSuggestion(project)}>
            <span><strong>{project.title}</strong><small>{project.category}{project.year ? ` · ${project.year}` : ''}</small></span><ArrowUpRight className="cases-search-option-arrow diagonal-arrow" size={16} strokeWidth={1.8} aria-hidden="true" />
          </button>) : <p>Nenhum projeto encontrado</p>}
        </div>}
      </div>
      <span className="cases-search-count" aria-live="polite">{matchingProjects.length} {matchingProjects.length === 1 ? 'projeto' : 'projetos'}</span>
      <div className="cases-category-filter" role="group" aria-label="Filtrar projetos por áreas. Você pode selecionar mais de uma.">
        <button type="button" className={selectedGroups.length === 0 ? 'is-active' : ''} aria-pressed={selectedGroups.length === 0} onClick={() => setSelectedGroups([])}>Todos <span>{caseStudies.length}</span></button>
        {caseFilterGroups.map(group => {
          const count = caseStudies.filter(project => group.categories.some(category => category === project.category)).length
          const isSelected = selectedGroups.includes(group.id)
          return <button type="button" className={isSelected ? 'is-active' : ''} aria-pressed={isSelected} key={group.id} onClick={() => setSelectedGroups(current => isSelected ? current.filter(id => id !== group.id) : [...current, group.id])}>{group.label} <span>{count}</span></button>
        })}
      </div>
    </div>
    {matchingProjects.length === 0 ? <div className="cases-empty" role="status"><strong>Nenhum projeto encontrado</strong><span>Tente outro nome, categoria ou serviço.</span></div> :
    <section className="cases-grid" aria-label="Projetos selecionados">
      {matchingProjects.map((project, index) => <article className={`case-item case-item-${index % 4}`} id={`case-${project.id}`} key={project.id}>
        <CaseGallery project={project} />
        <div className="case-copy">
          <p className="eyebrow">{project.category}</p>
          <h2>{project.title}</h2>
          {(project.service || project.year || project.status) && <div className="case-meta">{project.service && <span>{project.service}</span>}{project.year && <span>{project.year}</span>}{project.status && <span>{project.status}</span>}</div>}
          <p>{project.description}</p>
          <div className="case-actions">
            {project.prototype ? <a className="case-link" href={`#prototype-${project.id}`}>Explorar protótipo <span aria-hidden="true">↓</span></a> : project.showCaseLink === false || !project.url ? null : <a className="case-link" href={project.url} target="_blank" rel="noreferrer">Ver projeto <span aria-hidden="true"><ArrowUpRight className="diagonal-arrow" size={18} strokeWidth={1.8} /></span></a>}
            <CaseShareLink project={project} />
          </div>
        </div>
      </article>)}
    </section>}
    <Footer />
  </main>
}

function Contact() {
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle')
  const [turnstileToken, setTurnstileToken] = useState('')
  const turnstileContainer = useRef<HTMLDivElement>(null)
  const turnstileWidget = useRef<string | null>(null)
  const formStartedAt = useRef(Date.now())
  useEffect(() => {
    const renderWidget = () => {
      if (!turnstileContainer.current || !window.turnstile || turnstileWidget.current) return
      turnstileWidget.current = window.turnstile.render(turnstileContainer.current, {
        sitekey: turnstileSiteKey,
        callback: token => setTurnstileToken(token),
        'expired-callback': () => setTurnstileToken(''),
        'error-callback': () => setTurnstileToken(''),
      })
    }
    if (window.turnstile) renderWidget()
    else {
      const existing = document.querySelector('script[data-turnstile]') as HTMLScriptElement | null
      const script = existing || document.createElement('script')
      if (!existing) { script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; script.async = true; script.defer = true; script.dataset.turnstile = 'true'; document.head.appendChild(script) }
      script.addEventListener('load', renderWidget)
      return () => script.removeEventListener('load', renderWidget)
    }
    return () => { if (turnstileWidget.current && window.turnstile) { window.turnstile.remove(turnstileWidget.current); turnstileWidget.current = null } }
  }, [])
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    const honeypot = String(formData.get('website') || '').trim()
    const lastSubmission = Number(window.sessionStorage.getItem('haus-last-contact-submit') || 0)
    const elapsed = Date.now() - formStartedAt.current
    if (honeypot || elapsed < 1800 || Date.now() - lastSubmission < 60000 || !turnstileToken) {
      setStatus('error')
      return
    }
    const payload = {
      action: 'contact.create',
      nome: String(formData.get('nome') || ''),
      email: String(formData.get('email') || ''),
      mensagem: String(formData.get('mensagem') || ''),
      turnstileToken,
      requestId: createRequestId(),
    }
    setStatus('sending')
    try {
      await fetch(contactEndpoint, {
        method: 'POST',
        mode: 'no-cors',
        credentials: 'omit',
        referrerPolicy: 'strict-origin-when-cross-origin',
        // Texto simples evita preflight; o Apps Script interpreta o conteúdo como JSON.
        body: JSON.stringify(payload),
      })
      form.reset()
      setTurnstileToken('')
      if (turnstileWidget.current && window.turnstile) window.turnstile.reset(turnstileWidget.current)
      window.sessionStorage.setItem('haus-last-contact-submit', String(Date.now()))
      setStatus('success')
    } catch {
      setStatus('error')
    }
  }
  return <main className="contact-page">
    <Grid />
    <SiteHeader />
    <section className="contact-layout">
      <div className="contact-intro">
        <p className="eyebrow">Haus / Contato</p>
        <h1><span className="display-line">Vamos criar</span><br /><span className="display-line display-line-muted">algo juntos?</span></h1>
        <p>Conte um pouco sobre o seu próximo projeto. A gente responde em até dois dias úteis.</p>
        <a className="contact-email" href="mailto:contato@haus.art.br">contato@haus.art.br <span aria-hidden="true"><ArrowUpRight className="diagonal-arrow" size={21} strokeWidth={1.8} /></span></a>
      </div>
      <form className="contact-form" onSubmit={submit}>
        <label className="contact-honeypot" aria-hidden="true">Website<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label>
        <label>Nome<input name="nome" type="text" placeholder="Seu nome" minLength={2} required /></label>
        <label>E-mail<input name="email" type="email" placeholder="voce@empresa.com" required /></label>
        <label>Fale sobre seu projeto<textarea name="mensagem" placeholder="Como podemos ajudar?" rows={5} minLength={12} required /></label>
        <div ref={turnstileContainer} className="contact-turnstile" aria-label="Verificação antispam" />
        <button type="submit" disabled={status === 'sending'}>{status === 'success' ? 'Mensagem enviada ✓' : status === 'sending' ? 'Enviando…' : <>{status === 'error' ? 'Tentar novamente' : 'Enviar mensagem'} <ArrowUpRight className="diagonal-arrow" size={17} strokeWidth={1.8} aria-hidden="true" /></>}</button>
        {status === 'error' && <p className="contact-form-status" role="alert">Não foi possível enviar agora. Tente novamente.</p>}
        {status === 'success' && <p className="contact-form-status" role="status">Recebemos sua mensagem e entraremos em contato.</p>}
      </form>
    </section>
    <Footer />
  </main>
}

type ThreeGroup = import('three').Group
type ThreeVector3 = import('three').Vector3
type ThreeLineSegments = import('three').LineSegments
type ThreeLineBasicMaterial = import('three').LineBasicMaterial
type ThreeTexture = import('three').Texture

function BudgetHeroScene() {
  const hostRef = useRef<HTMLDivElement>(null)
  const sceneModeRef = useRef<((mode: 'site' | 'system') => void) | null>(null)
  const [mode, setMode] = useState<'site' | 'system'>('site')
  const modeRef = useRef(mode)
  modeRef.current = mode

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let disposed = false
    let visible = true
    let animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let renderer: import('three').WebGLRenderer | undefined
    let resizeObserver: ResizeObserver | undefined
    let intersectionObserver: IntersectionObserver | undefined
    const cleanups: Array<() => void> = []

    const createScene = async () => {
      try {
        const THREE = await import('three')
        if (disposed || !host) return
        const [siteTexture, systemTexture] = await Promise.all([
          new THREE.TextureLoader().loadAsync(assetPath('/assets/cases/centro-oeste/ui-00.webp')),
          new THREE.TextureLoader().loadAsync(assetPath('/assets/cases/santa-casa/ui-01.webp')),
        ])
        if (disposed) { siteTexture.dispose(); systemTexture.dispose(); return }
        siteTexture.colorSpace = THREE.SRGBColorSpace
        systemTexture.colorSpace = THREE.SRGBColorSpace

        const scene = new THREE.Scene()
        const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40)
        camera.position.set(0, 0, 6.8)
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
        renderer.setClearColor(0x000000, 0)
        host.insertBefore(renderer.domElement, host.firstChild)
        renderer.domElement.setAttribute('aria-hidden', 'true')

        const resources: Array<{ dispose: () => void }> = [siteTexture, systemTexture]
        const keep = <T extends { dispose: () => void }>(resource: T) => (resources.push(resource), resource)
        const stage = new THREE.Group()
        scene.add(stage)
        const screens: Array<{ root: ThreeGroup; rim: ThreeLineSegments; mode: 'site' | 'system'; material: ThreeLineBasicMaterial }> = []
        const makeScreen = (texture: ThreeTexture, kind: 'site' | 'system') => {
          const root = new THREE.Group()
          root.rotation.set(kind === 'site' ? -0.025 : 0.04, kind === 'site' ? -0.17 : 0.21, kind === 'site' ? -0.025 : 0.035)
          stage.add(root)
          const bezelMaterial = keep(new THREE.MeshStandardMaterial({ color: 0x101813, metalness: 0.72, roughness: 0.28, transparent: true, opacity: 0.97 }))
          const bezel = new THREE.Mesh(keep(new THREE.BoxGeometry(3.64, 2.48, 0.16)), bezelMaterial)
          root.add(bezel)
          const rimMaterial = keep(new THREE.LineBasicMaterial({ color: kind === 'site' ? 0x21e878 : 0xc7d3ca, transparent: true, opacity: kind === 'site' ? 0.82 : 0.5 }))
          const rim = new THREE.LineSegments(keep(new THREE.EdgesGeometry(new THREE.BoxGeometry(3.64, 2.48, 0.16))), rimMaterial)
          root.add(rim)
          const screen = new THREE.Mesh(keep(new THREE.PlaneGeometry(3.47, 2.25)), keep(new THREE.MeshBasicMaterial({ map: texture, toneMapped: false })))
          screen.position.z = 0.084
          root.add(screen)
          const led = new THREE.Mesh(keep(new THREE.SphereGeometry(0.018, 12, 10)), keep(new THREE.MeshBasicMaterial({ color: 0x32f17c })))
          led.position.set(1.72, 1.17, 0.09)
          root.add(led)
          const hit = new THREE.Mesh(keep(new THREE.PlaneGeometry(3.47, 2.25)), keep(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.001, colorWrite: false, side: THREE.DoubleSide })))
          hit.position.z = 0.092
          root.add(hit)
          screens.push({ root, rim, mode: kind, material: rimMaterial })
          return { root, hit }
        }
        const site = makeScreen(siteTexture, 'site')
        const system = makeScreen(systemTexture, 'system')
        const ambient = new THREE.AmbientLight(0xffffff, 1.4)
        scene.add(ambient)
        const keyLight = new THREE.PointLight(0x24df73, 18, 10)
        keyLight.position.set(-2.8, 2.8, 3.8)
        scene.add(keyLight)
        const accentLight = new THREE.PointLight(0x8affb7, 8, 7)
        accentLight.position.set(3, -2, 2)
        scene.add(accentLight)
        const halo = new THREE.Mesh(keep(new THREE.TorusGeometry(2.32, 0.008, 5, 160)), keep(new THREE.MeshBasicMaterial({ color: 0x22df72, transparent: true, opacity: 0.32 })))
        halo.position.set(0.1, 0, -0.6)
        halo.rotation.set(0.92, 0.12, -0.18)
        scene.add(halo)
        const raycaster = new THREE.Raycaster()
        const pointer = new THREE.Vector2()
        const cursor = new THREE.Group()
        const cursorRing = new THREE.LineSegments(keep(new THREE.EdgesGeometry(new THREE.RingGeometry(0.075, 0.095, 24))), keep(new THREE.LineBasicMaterial({ color: 0xd8ffe5, transparent: true, opacity: 0.96 })))
        cursor.add(cursorRing)
        scene.add(cursor)
        cursor.visible = false
        let hovered: 'site' | 'system' | null = null
        let targetMode: 'site' | 'system' = mode
        let tiltX = 0
        let tiltY = 0
        let frameTime = 0

        const setSceneMode = (next: 'site' | 'system') => {
          targetMode = next
          if (!animate) {
            const front = next === 'site' ? site.root : system.root
            const back = next === 'site' ? system.root : site.root
            front.position.set(0.16, 0.12, 0.5)
            front.scale.setScalar(1)
            back.position.set(-0.38, -0.33, -0.65)
            back.scale.setScalar(0.72)
            back.rotation.z = next === 'site' ? 0.035 : -0.025
            renderer?.render(scene, camera)
          }
        }
        sceneModeRef.current = setSceneMode
        setSceneMode(modeRef.current)

        const renderCurrent = () => renderer?.render(scene, camera)
        const updatePointer = (event: PointerEvent) => {
          if (!renderer) return
          if (event.target instanceof Element && event.target.closest('.hero-viewer-controls')) {
            hovered = null
            cursor.visible = false
            renderCurrent()
            return
          }
          const bounds = renderer.domElement.getBoundingClientRect()
          pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1
          pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1
          tiltY = pointer.x * -0.12
          tiltX = pointer.y * 0.065
          raycaster.setFromCamera(pointer, camera)
          stage.updateMatrixWorld(true)
          const hits = raycaster.intersectObjects([site.hit, system.hit], false)
          hovered = hits.length ? screens.find((screen) => screen.root === hits[0].object.parent)?.mode ?? null : null
          cursor.visible = hits.length > 0
          if (hits[0]) cursor.position.copy(hits[0].point).add(new THREE.Vector3(0, 0, 0.06))
          screens.forEach((screen) => { screen.material.opacity = screen.mode === hovered ? 1 : screen.mode === targetMode ? 0.82 : 0.34 })
          if (!animate) {
            stage.rotation.set(tiltX, tiltY, 0)
            renderCurrent()
          }
        }
        const onPointerDown = (event: PointerEvent) => {
          if (event.target instanceof Element && event.target.closest('.hero-viewer-controls')) return
          updatePointer(event)
          if (!hovered) return
          setMode(hovered)
          setSceneMode(hovered)
        }
        const onPointerLeave = () => {
          hovered = null
          cursor.visible = false
          screens.forEach((screen) => { screen.material.opacity = screen.mode === targetMode ? 0.82 : 0.34 })
          if (!animate) {
            stage.rotation.set(0, 0, 0)
            renderCurrent()
          }
        }
        host.addEventListener('pointermove', updatePointer)
        host.addEventListener('pointerdown', onPointerDown)
        host.addEventListener('pointerleave', onPointerLeave)
        cleanups.push(() => {
          host.removeEventListener('pointermove', updatePointer)
          host.removeEventListener('pointerdown', onPointerDown)
          host.removeEventListener('pointerleave', onPointerLeave)
        })

        const resize = () => {
          if (!renderer || !host) return
          const { width, height } = host.getBoundingClientRect()
          if (width < 1 || height < 1) return
          renderer.setSize(width, height, false)
          camera.aspect = width / height
          camera.updateProjectionMatrix()
          renderCurrent()
        }
        resizeObserver = new ResizeObserver(resize)
        resizeObserver.observe(host)
        window.addEventListener('resize', resize)
        cleanups.push(() => window.removeEventListener('resize', resize))
        intersectionObserver = new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting
          if (visible) renderCurrent()
        }, { threshold: 0.05 })
        intersectionObserver.observe(host)
        const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
        const onMotionChange = (event: MediaQueryListEvent) => {
          animate = !event.matches
          renderer?.setAnimationLoop(animate ? animateFrame : null)
          if (!animate) { setSceneMode(targetMode); renderCurrent() }
        }
        motionPreference.addEventListener('change', onMotionChange)
        cleanups.push(() => motionPreference.removeEventListener('change', onMotionChange))

        let previousTime = 0
        const animateFrame = (time: number) => {
          if (!renderer || !visible || !animate || time - previousTime < 32) return
          previousTime = time
          const delta = Math.min((time - frameTime) * 0.001 || 0.032, 0.06)
          frameTime = time
          const front = targetMode === 'site' ? site.root : system.root
          const back = targetMode === 'site' ? system.root : site.root
          front.position.lerp(new THREE.Vector3(0.16, 0.12, 0.5), 1 - Math.exp(-delta * 4.8))
          front.scale.lerp(new THREE.Vector3(1, 1, 1), 1 - Math.exp(-delta * 4.8))
          back.position.lerp(new THREE.Vector3(-0.38, -0.33, -0.65), 1 - Math.exp(-delta * 4.8))
          back.scale.lerp(new THREE.Vector3(0.72, 0.72, 0.72), 1 - Math.exp(-delta * 4.8))
          stage.rotation.x += ((hovered ? tiltX : 0) - stage.rotation.x) * 0.06
          stage.rotation.y += ((hovered ? tiltY : 0) - stage.rotation.y) * 0.06
          halo.rotation.z += 0.0009
          cursorRing.rotation.z += 0.018
          renderer.render(scene, camera)
        }
        renderer.setAnimationLoop(animate ? animateFrame : null)
        resize()
        cleanups.push(() => {
          sceneModeRef.current = null
          renderer?.setAnimationLoop(null)
          resources.forEach((resource) => resource.dispose())
          renderer?.dispose()
          renderer?.domElement.remove()
          renderer = undefined
        })
      } catch {
        renderer?.dispose()
        renderer?.domElement.remove()
        renderer = undefined
        host?.classList.add('budget-hero-graphic-fallback')
      }
    }

    void createScene()
    return () => {
      disposed = true
      resizeObserver?.disconnect()
      intersectionObserver?.disconnect()
      cleanups.forEach((cleanup) => cleanup())
      host.classList.remove('budget-hero-graphic-fallback')
    }
  }, [])

  useEffect(() => { sceneModeRef.current?.(mode) }, [mode])
  const chooseMode = (next: 'site' | 'system') => {
    setMode(next)
    sceneModeRef.current?.(next)
  }
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      chooseMode(event.key === 'ArrowLeft' ? 'site' : 'system')
    }
  }

  return <div className="budget-hero-graphic" ref={hostRef} role="group" tabIndex={0} aria-label="Prévia interativa de site e sistema. Passe o cursor ou toque nas telas para explorar. Use as setas do teclado para alternar entre exemplos.">
    <div className="hero-scene-heading"><span>PROJETOS EM CAMADAS</span><i>01 — 02</i></div>
    <div className="hero-viewer-controls" role="tablist" aria-label="Escolha a prévia">
      <button type="button" role="tab" aria-selected={mode === 'site'} onClick={() => chooseMode('site')}>Website <span>Centro Oeste</span></button>
      <button type="button" role="tab" aria-selected={mode === 'system'} onClick={() => chooseMode('system')}>Sistema <span>Santa Casa</span></button>
    </div>
    <span className="hero-scene-hint">MOVA O CURSOR PARA EXPLORAR</span>
  </div>
}

function BudgetRequest() {
  const [need, setNeed] = useState('um site para captar clientes')
  const [leadName, setLeadName] = useState('')
  const [leadDetails, setLeadDetails] = useState('')
  const message = useMemo(() => {
    const name = leadName.trim()
    const detail = leadDetails.trim()
    let text = 'Olá! Vim pela página da haus.art.br'
    if (name) text += `, sou ${name}`
    text += `. Quero ${need} para o meu negócio. Podemos conversar?`
    if (detail) text += `\n\n${detail}`
    return text
  }, [leadName, leadDetails, need])
  const whatsappHref = `https://wa.me/5513981257487?text=${encodeURIComponent(message)}`
  const emailHref = `mailto:contato@haus.art.br?subject=${encodeURIComponent('Quero falar sobre um projeto — haus.art.br')}&body=${encodeURIComponent(message)}`
  const projectCards = [
    { type: 'Site', name: 'Centro Oeste Laticínios', image: '/assets/cases/centro-oeste/ui-00.webp', alt: 'Página inicial do site da Centro Oeste Laticínios', description: 'Fundada em 1993, em Campolândia, Goiás, a Centro Oeste Laticínios começou produzindo queijos de alta qualidade e expandiu sua operação com uma moderna fábrica em Piranhas.', url: 'https://centrooestelaticinios.com.br/', action: 'Quero um site assim' },
    { type: 'Site', name: 'Vivacemare', image: '/assets/cases/vivacemare/cover.webp', alt: 'Apresentação do site da Vivacemare Investimentos', description: 'Website institucional para uma assessoria de investimentos que transforma patrimônio em relações de longo prazo, com visão 360° para pessoas físicas, empresas e clientes Private.', url: 'https://vivaceinvestimentos.com.br/', action: 'Quero um site assim' },
    { type: 'Sistema', name: 'Santa Casa', image: '/assets/cases/santa-casa/ui-01.webp', alt: 'Interface da plataforma de processos seletivos da Santa Casa', description: 'Sistema de Gestão de Processos Seletivos com Agente Recrutador de IA.', url: 'https://seletivoscsbc.com.br/', action: 'Quero um sistema assim' },
    { type: 'Sistema · Oficinas mecânicas', name: 'OSTurbo', image: '/assets/cases/os-turbo/01.webp', alt: 'Interface do sistema OSTurbo para gestão de oficinas mecânicas', description: 'Sistema de gestão para oficinas que centraliza ordens de serviço, orçamentos, catálogo, checklist fotográfico, WhatsApp e relatórios financeiros.', url: 'https://app.osturbo.com.br', action: 'Quero um sistema assim' },
  ]
  const needs = [
    ['um site para captar clientes', 'Site'],
    ['um sistema / app sob medida', 'Sistema'],
  ] as const
  return <main className="contact-page budget-page">
    <Grid />
    <SiteHeader />
    <div className="budget-content">
      <section className="budget-hero" id="topo">
        <div className="budget-hero-main">
          <p className="budget-kicker">Sites · Sistemas</p>
          <h1>Sites que captam.<br /><span>Sistemas que</span> <b className="budget-rotating">organizam.</b></h1>
          <p className="budget-lead">A <strong>Haus Art Design Studio</strong>, em Santos/SP, cria <strong>sites e sistemas</strong> para o seu negócio sair do papel, aparecer bem e trabalhar com mais facilidade. Design e tecnologia no mesmo lugar — do site que recebe o cliente ao sistema que toca a operação.</p>
          <div className="budget-hero-actions"><a className="budget-button primary" href="https://wa.me/5513981257487?text=Ol%C3%A1!%20Vim%20pela%20p%C3%A1gina%20da%20haus.art.br%20e%20quero%20falar%20sobre%20um%20projeto." target="_blank" rel="noreferrer">Chamar no WhatsApp</a><a className="budget-button secondary" href="#exemplos">Ver exemplos de trabalho</a></div>
        </div>
        <BudgetHeroScene />
        <div className="budget-hero-meta"><span><strong>Haus Art &amp; Tech</strong></span><span><i>●</i> Santos/SP</span><span>Sites <i>·</i> Sistemas <i>·</i> Apps sob medida</span></div>
        <nav className="budget-local-nav" aria-label="Seções desta página"><a href="#servicos">O que fazemos</a><a href="#exemplos">Exemplos</a><a href="#como-funciona">Como funciona</a><a href="#contato">Contato</a></nav>
      </section>

      <section className="budget-section" id="servicos">
        <p className="budget-kicker">O que fazemos</p>
        <h2>Seu negócio ainda depende<br /><span>do papel e do improviso?</span></h2>
        <p className="budget-lead">Duas frentes, um objetivo: o site que recebe o cliente e o sistema que organiza a operação no dia a dia.</p>
        <div className="budget-service-grid">
          <article className="budget-service"><span className="budget-index">01</span><h3>Sites que captam clientes</h3><p>Site rápido, bonito no celular e feito para transformar visita em conversa no WhatsApp.</p><ul><li>Site institucional e páginas de captação</li><li>Botão de WhatsApp e contato em destaque</li><li>Presença no Google, para ser encontrado</li></ul><p className="budget-examples">Exemplos <strong>Centro Oeste</strong> e <strong>Vivacemare</strong></p><a href="https://wa.me/5513981257487?text=Ol%C3%A1!%20Quero%20um%20site%20para%20o%20meu%20neg%C3%B3cio.%20Podemos%20conversar%3F" target="_blank" rel="noreferrer">Pedir orçamento de site <ArrowUpRight size={16} aria-hidden="true" /></a></article>
          <article className="budget-service"><span className="budget-index">02</span><h3>Sistemas &amp; apps sob medida</h3><p>Quando a planilha e o caderno não dão mais conta, a gente constrói a ferramenta do seu processo.</p><ul><li>Gestão de pedidos, clientes e equipe</li><li>Funciona no celular e no computador</li><li>Feito para a rotina real do seu negócio</li></ul><p className="budget-examples">Exemplos <strong>Santa Casa</strong> e <strong>OSTurbo</strong></p><a href="https://wa.me/5513981257487?text=Ol%C3%A1!%20Quero%20um%20sistema%20%2F%20app%20para%20o%20meu%20neg%C3%B3cio.%20Podemos%20conversar%3F" target="_blank" rel="noreferrer">Pedir orçamento de sistema <ArrowUpRight size={16} aria-hidden="true" /></a></article>
        </div>
      </section>

      <section className="budget-section" id="exemplos">
        <p className="budget-kicker">Exemplos de trabalho</p>
        <h2>Sites e sistemas<br /><span>feitos pela <b>Haus.</b></span></h2>
        <p className="budget-lead">Do site que apresenta o negócio ao sistema que organiza a rotina: é esse o trabalho que colocamos para funcionar pelo seu negócio também.</p>
        <div className="budget-project-grid">{projectCards.map(project => <article className="budget-project" key={project.name}><figure><img src={assetPath(project.image)} alt={project.alt} loading="lazy" decoding="async" /></figure><div className="budget-project-body"><span className="budget-project-tag">{project.type}</span><h3>{project.name}</h3><p>{project.description}</p><div className="budget-project-links">{project.url && <a className="budget-live-link" href={project.url} target="_blank" rel="noreferrer">{project.name === 'OSTurbo' ? 'Conhecer o OSTurbo' : project.type === 'Site' ? 'Ver site' : 'Ver sistema'} <ArrowUpRight size={15} aria-hidden="true" /></a>}<a className="budget-project-cta" href={`https://wa.me/5513981257487?text=${encodeURIComponent(`Olá! Vi o exemplo de ${project.name} e quero ${project.type === 'Site' ? 'um site' : 'um sistema'} para o meu negócio.`)}`} target="_blank" rel="noreferrer">{project.action}</a></div></div></article>)}</div>
      </section>

      <section className="budget-section" id="como-funciona">
        <p className="budget-kicker">Como funciona</p><h2>Da conversa<br /><span>ao negócio no ar.</span></h2>
        <div className="budget-steps"><article><span>PASSO 1</span><h3>Conversa sem compromisso</h3><p>Você chama no WhatsApp e conta o que precisa: um site, um sistema ou os dois. A gente entende o seu momento antes de propor qualquer coisa.</p></article><article><span>PASSO 2</span><h3>Proposta clara</h3><p>Você recebe o que será feito, em que ordem e quanto custa — sem letra miúda. Só começa quando fizer sentido para você.</p></article><article><span>PASSO 3</span><h3>Entrega e acompanhamento</h3><p>Colocamos no ar e acompanhamos o uso real: o que o cliente clica, onde ele chama, o que pode melhorar. O trabalho não para na entrega.</p></article></div>
        <div className="budget-composer" id="orcamento"><h3>Monte sua mensagem</h3><p>Escolha o que você precisa e a gente já deixa a mensagem pronta. É só tocar em enviar — abre direto no seu WhatsApp.</p><fieldset className="budget-types"><legend>O que você precisa?</legend><div>{needs.map(([value, label]) => <button key={value} type="button" aria-pressed={need === value} onClick={() => setNeed(value)}>{label}</button>)}</div></fieldset><label className="budget-name-field">Seu nome e o nome do negócio<input type="text" value={leadName} onChange={event => setLeadName(event.target.value)} placeholder="Ex.: Maria, da Padaria Central" autoComplete="name" /></label><label className="budget-name-field">Quer contar mais alguma coisa? <span>(opcional)</span><textarea value={leadDetails} onChange={event => setLeadDetails(event.target.value)} placeholder="Ex.: hoje anoto os pedidos no papel e quero um sistema para organizar a rotina." rows={4} /></label><div className="budget-message-preview" aria-live="polite"><span>Sua mensagem</span><p>{message}</p></div><div className="budget-hero-actions"><a className="budget-button primary" href={whatsappHref} target="_blank" rel="noreferrer">Enviar pelo WhatsApp</a><a className="budget-button secondary" href={emailHref}>Enviar por e-mail</a></div></div>
      </section>

      <section className="budget-section budget-about" id="sobre"><div><p className="budget-kicker">Quem faz</p><h2>Design com<br /><span>cabeça de negócio.</span></h2><p className="budget-lead">A Haus é o estúdio de <strong>Sidnei Barros</strong>, designer em Santos/SP com mais de dez anos de estrada em design, formação em Design Gráfico e MBA em Marketing Digital. Aqui, estética e resultado andam juntos: cada site e cada sistema nasce para ser bonito <em>e</em> funcionar bem no dia a dia do negócio.</p><div className="budget-faq"><details><summary>Preciso já ter um site para começar?</summary><p>Não. Muita gente chega só com a ideia ou com o negócio funcionando no improviso. A gente começa pelo que faz mais diferença primeiro — às vezes é o site com WhatsApp, às vezes é o sistema que organiza a rotina — e evolui por etapas.</p></details><details><summary>Vocês fazem só o design ou também colocam no ar?</summary><p>Os dois. A Haus projeta e constrói: o site e o sistema saem daqui funcionando, como nos exemplos que você viu acima. Você não precisa contratar outra empresa para tirar do papel.</p></details><details><summary>Quanto custa?</summary><p>Depende do tamanho do projeto — por isso não trabalhamos com tabela pronta. Na conversa inicial a gente entende o que você precisa e monta uma proposta clara, sem compromisso. Chama no WhatsApp que a gente te passa os próximos passos.</p></details><details><summary>Atendem fora de Santos?</summary><p>A base é Santos/SP, mas o trabalho é digital: conversa, proposta e entrega acontecem online, pelo WhatsApp e e-mail. Conta pra gente onde você está que a gente combina o melhor formato.</p></details></div></div><dl className="budget-facts"><div><dt>Estúdio</dt><dd>Haus Art Design Studio</dd></div><div><dt>Base</dt><dd>Santos/SP</dd></div><div><dt>Atuação</dt><dd>Sites · Sistemas</dd></div><div><dt>Site</dt><dd><a href="https://haus.art.br" target="_blank" rel="noreferrer">haus.art.br <ArrowUpRight size={14} aria-hidden="true" /></a></dd></div></dl></section>

      <section className="budget-section budget-final" id="contato"><p className="budget-kicker">Fale com a Haus</p><h2>Como podemos<br /><span>ajudar?</span></h2><p className="budget-lead">Conta o que o seu negócio precisa. A primeira conversa é sem compromisso — e já sai dela com um caminho claro.</p><div className="budget-contact-grid"><a href="https://wa.me/5513981257487?text=Ol%C3%A1!%20Vim%20pela%20p%C3%A1gina%20da%20haus.art.br%20e%20quero%20falar%20sobre%20um%20projeto." target="_blank" rel="noreferrer"><span>WhatsApp</span><strong>(13) 98125-7487</strong><small>Resposta direta do estúdio, sem robô de atendimento.</small></a><a href="mailto:contato@haus.art.br?subject=Quero%20falar%20sobre%20um%20projeto%20%E2%80%94%20haus.art.br"><span>E-mail</span><strong>contato@haus.art.br</strong><small>Prefere escrever com calma? Manda por aqui.</small></a></div></section>
    </div>
    <footer className="budget-footer"><a className="budget-footer-logo" href="#topo">haus<span>|</span></a><span>Estratégia · Forma · Presença — Santos/SP</span><a href="mailto:contato@haus.art.br">contato@haus.art.br</a><a href="https://haus.art.br" target="_blank" rel="noreferrer">haus.art.br</a></footer>
  </main>
}

function LazyFigmaPrototype({ src, title }: { src: string; title: string }) {
  const frameRef = useRef<HTMLDivElement>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const loadFallbackRef = useRef<number | null>(null)
  const isLoadedRef = useRef(false)
  const [shouldLoad, setShouldLoad] = useState(false)
  const [isLoaded, setIsLoaded] = useState(false)

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!['https://www.figma.com', 'https://embed.figma.com'].includes(event.origin)) return
      if (event.source !== iframeRef.current?.contentWindow || event.data?.type !== 'INITIAL_LOAD') return
      if (loadFallbackRef.current !== null) window.clearTimeout(loadFallbackRef.current)
      isLoadedRef.current = true
      setIsLoaded(true)
    }
    window.addEventListener('message', handleMessage)

    const cleanup = () => {
      window.removeEventListener('message', handleMessage)
      if (loadFallbackRef.current !== null) window.clearTimeout(loadFallbackRef.current)
    }
    const frame = frameRef.current
    if (!frame) return cleanup
    if (!('IntersectionObserver' in window)) {
      setShouldLoad(true)
      return cleanup
    }
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      setShouldLoad(true)
      observer.disconnect()
    }, { rootMargin: '500px 0px' })
    observer.observe(frame)
    return () => {
      observer.disconnect()
      cleanup()
    }
  }, [])

  return <div ref={frameRef} className={`case-prototype-frame ${isLoaded ? 'is-loaded' : ''}`}>
    {shouldLoad && <iframe ref={iframeRef} src={src} title={title} loading="eager" allow="fullscreen" onLoad={() => {
      if (isLoadedRef.current || loadFallbackRef.current !== null) return
      loadFallbackRef.current = window.setTimeout(() => {
        isLoadedRef.current = true
        setIsLoaded(true)
      }, 1800)
    }} />}
    {!isLoaded && <div className="case-prototype-loading" role="status" aria-live="polite" aria-label={shouldLoad ? 'Carregando protótipo Figma' : 'Protótipo aguardando carregamento'}>
      <div className="case-prototype-loader-brand">
        <img src="/brand/logo-dark.svg" alt="" />
        <span className="case-prototype-loader-progress" aria-hidden="true" />
      </div>
    </div>}
  </div>
}

function CaseGallery({ project }: { project: CaseStudy }) {
  const [active, setActive] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [isInView, setIsInView] = useState(false)
  const [isLightboxOpen, setIsLightboxOpen] = useState(false)
  const [isPortraitImage, setIsPortraitImage] = useState(false)
  const galleryRef = useRef<HTMLDivElement>(null)
  const touchStartX = useRef<number | null>(null)
  const handledArrivalZoom = useRef(false)
  const zoomTriggerRef = useRef<HTMLButtonElement>(null)
  const closeLightboxRef = useRef<HTMLButtonElement>(null)
  const isDigital = project.category === 'Website'
  const mediaCount = project.images.length
  const shouldZoomPortraitOnArrival = project.images.length === 1 && !project.prototype && new URLSearchParams(window.location.search).get('zoom') === '1' && window.location.hash === `#case-${project.id}`
  const next = () => { setIsPortraitImage(false); setActive(index => (index + 1) % mediaCount) }
  const previous = () => { setIsPortraitImage(false); setActive(index => (index - 1 + mediaCount) % mediaCount) }
  const nextImage = () => { setIsPortraitImage(false); setActive(index => (index + 1) % project.images.length) }
  const previousImage = () => { setIsPortraitImage(false); setActive(index => (index - 1 + project.images.length) % project.images.length) }
  useEffect(() => {
    if (!isInView || isPaused || isLightboxOpen || project.images.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(next, 4000)
    return () => window.clearInterval(timer)
  }, [active, isInView, isPaused, isLightboxOpen, mediaCount, project.images.length])
  useEffect(() => {
    const element = galleryRef.current
    if (!element || !('IntersectionObserver' in window)) {
      setIsInView(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => setIsInView(entry.isIntersecting), { threshold: 0.15 })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (!isLightboxOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeLightboxRef.current?.focus()
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setIsLightboxOpen(false)
      if (event.key === 'ArrowRight' && project.images.length > 1) { event.preventDefault(); nextImage() }
      if (event.key === 'ArrowLeft' && project.images.length > 1) { event.preventDefault(); previousImage() }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      zoomTriggerRef.current?.focus()
    }
  }, [isLightboxOpen, project.images.length])
  const handleLightboxTouchStart = (event: TouchEvent<HTMLDivElement>) => { touchStartX.current = event.changedTouches[0]?.clientX ?? null }
  const handleLightboxTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null || project.images.length < 2) return
    const endX = event.changedTouches[0]?.clientX
    if (endX === undefined) return
    const distance = endX - touchStartX.current
    if (Math.abs(distance) > 50) distance < 0 ? nextImage() : previousImage()
    touchStartX.current = null
  }
  return <div ref={galleryRef} className={`case-gallery ${project.prototype ? 'has-prototype' : ''}`} onMouseEnter={() => setIsPaused(true)} onMouseLeave={() => setIsPaused(false)} onFocusCapture={() => setIsPaused(true)} onBlurCapture={() => setIsPaused(false)}>
    {project.prototype && <div className="case-prototype" id={`prototype-${project.id}`}>
      <div className="case-prototype-heading"><span className="eyebrow">Protótipo interativo</span><span>Figma · ao vivo</span></div>
      <LazyFigmaPrototype src={project.prototype} title={`Protótipo Figma de ${project.title}`} />
    </div>}
    {!project.prototype && <div className="case-reference">
      {project.prototype && <div className="case-reference-label"><span>Visão do projeto</span><span>{project.images.length} {project.images.length === 1 ? 'imagem' : 'imagens'}</span></div>}
      <div className={`case-device ${isDigital ? 'is-line-frame' : ''}`}>
        <div className="case-device-screen">
          {isDigital && <i className="case-device-camera" aria-hidden="true" />}
          {isDigital && <div className="case-browser-bar" aria-hidden="true"><span className="case-browser-dots"><i /><i /><i /></span><span>{`haus.art.br / ${project.id}`}</span><b>{project.browserType || project.service || 'Digital experience'}</b></div>}
          <div
            className={`case-gallery-stage ${isDigital ? 'is-digital' : ''} ${project.id === 'vivacemare' ? 'is-vivacemare' : ''}`}
            onClick={event => {
              if ((event.target as HTMLElement).closest('button')) return
              if (active >= project.images.length) return
              setIsLightboxOpen(true)
            }}
            onContextMenu={(event) => event.preventDefault()}
            onDragStart={(event) => event.preventDefault()}
          >
            <div className="case-gallery-track" style={{ transform: `translateY(-${active * 100}%)` }}>
              {project.images.map((image, index) => <img className={[project.id === 'm4-logistica' && index === 0 ? 'is-m4-cover' : '', project.id === 'vivacemare' && index === 0 ? 'is-vivacemare-cover' : '', project.coverPosition && index === 0 ? 'is-cover-hero' : ''].filter(Boolean).join(' ') || undefined} key={image} src={assetPath(image)} alt={`${project.title} — imagem ${index + 1}`} loading="lazy" decoding="async" draggable={false} onLoad={event => {
                if (index !== 0) return
                const imageIsPortrait = event.currentTarget.naturalHeight > event.currentTarget.naturalWidth
                setIsPortraitImage(imageIsPortrait)
                if (imageIsPortrait && shouldZoomPortraitOnArrival && !handledArrivalZoom.current) {
                  handledArrivalZoom.current = true
                  setIsPaused(true)
                  setIsLightboxOpen(true)
                }
              }} />)}
            </div>
            {active < project.images.length && <button ref={zoomTriggerRef} className="case-gallery-expand" type="button" onClick={() => setIsLightboxOpen(true)} aria-label={`Ampliar imagem ${active + 1} de ${project.title}`} title="Ampliar imagem">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.4" /><path d="m15.5 15.5 4.2 4.2" /></svg>
            </button>}
            <div className="case-gallery-controls">
              <button type="button" onClick={previous} aria-label={`Conteúdo anterior de ${project.title}`}>←</button>
              <span><b>{String(active + 1).padStart(2, '0')}</b> / {String(mediaCount).padStart(2, '0')}</span>
              <button type="button" onClick={next} aria-label={`Próximo conteúdo de ${project.title}`}>→</button>
            </div>
          </div>
        </div>
        {isDigital && <div className="case-device-base" aria-hidden="true"><i /></div>}
      </div>
      <div className="case-gallery-dots" aria-label={`Selecionar conteúdo de ${project.title}`}>
        {project.images.map((image, index) => <button type="button" className={index === active ? 'is-active' : ''} key={image} onClick={() => { setIsPortraitImage(false); setActive(index) }} aria-label={`Ver imagem ${index + 1}`} />)}
      </div>
    </div>}
    {isLightboxOpen && createPortal(<div className="case-lightbox" role="dialog" aria-modal="true" aria-label={`Galeria ampliada: ${project.title}`} onClick={() => setIsLightboxOpen(false)}>
      <button ref={closeLightboxRef} className="case-lightbox-close" type="button" onClick={() => setIsLightboxOpen(false)} aria-label="Fechar imagem ampliada">×</button>
      {project.images.length > 1 && <button className="case-lightbox-arrow is-previous" type="button" onClick={event => { event.stopPropagation(); previousImage() }} aria-label={`Imagem anterior de ${project.title}`}>←</button>}
      <div className={`case-lightbox-content ${isPortraitImage ? 'is-portrait' : ''}`} onClick={event => event.stopPropagation()} onTouchStart={handleLightboxTouchStart} onTouchEnd={handleLightboxTouchEnd}>
        <img src={assetPath(project.images[active])} alt={`${project.title} — imagem ${active + 1} de ${project.images.length}`} onLoad={event => setIsPortraitImage(event.currentTarget.naturalHeight > event.currentTarget.naturalWidth)} decoding="async" draggable={false} />
        <span className="case-lightbox-caption">{project.title}<b>{String(active + 1).padStart(2, '0')} / {String(project.images.length).padStart(2, '0')}</b></span>
      </div>
      {project.images.length > 1 && <button className="case-lightbox-arrow is-next" type="button" onClick={event => { event.stopPropagation(); nextImage() }} aria-label={`Próxima imagem de ${project.title}`}>→</button>}
    </div>, document.body)}
  </div>
}

function TechnologySection() {
  const sectionRef = useRef<HTMLElement>(null)
  const [isVisible, setIsVisible] = useState(false)
  const technologies = [
    ['Gemini', 'AI e prototipação', 'gemini', assetPath('/assets/technologies/gemini.svg')],
    ['Firebase', 'Produtos conectados', 'firebase', assetPath('/assets/technologies/firebase.svg')],
    ['Figma', 'Sistemas de interface', 'figma', assetPath('/assets/technologies/figma.svg')],
    ['OpenAI', 'Inteligência aplicada', 'openai', assetPath('/assets/technologies/openai.svg')],
    ['AWS', 'Infraestrutura', 'aws', assetPath('/assets/technologies/aws.svg')],
    ['Google Cloud', 'Dados e escala', 'google', assetPath('/assets/technologies/google-cloud.svg')],
    ['Framer', 'Experiências web', 'framer', assetPath('/assets/technologies/framer.svg')],
    ['Blender', 'Imagem e 3D', 'blender', assetPath('/assets/technologies/blender.svg')],
  ]
  useEffect(() => {
    const section = sectionRef.current
    if (!section || !('IntersectionObserver' in window)) { setIsVisible(true); return }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setIsVisible(true)
      observer.disconnect()
    }, { threshold: .16 })
    observer.observe(section)
    return () => observer.disconnect()
  }, [])
  return <section ref={sectionRef} className={`about-technologies ${isVisible ? 'is-visible' : ''}`} aria-label="Tecnologias">
    <div className="about-technologies-heading">
      <p className="eyebrow">Tecnologias</p>
      <p>Ferramentas para transformar uma boa ideia em uma experiência que continua viva depois do lançamento.</p>
    </div>
    <div className="technology-grid">
      {technologies.map(([name, description, kind, icon], index) => <div className="technology-item" key={name} style={{ '--tech-delay': `${index * 65}ms` } as CSSProperties}>
        <span className={`technology-mark technology-mark-${kind}`} aria-hidden="true"><img src={icon} alt="" loading="lazy" /></span>
        <span><strong>{name}</strong><small>{description}</small></span>
      </div>)}
    </div>
  </section>
}

function About() {
  const services = ['Estratégia de marca', 'Identidade visual', 'Experiências digitais', 'Direção de arte']
  const steps = [
    ['01', 'Escuta', 'Entendemos o contexto, as ambições e o que torna cada negócio único.'],
    ['02', 'Ideia', 'Transformamos descobertas em uma direção clara, relevante e possível.'],
    ['03', 'Forma', 'Construímos sistemas visuais e experiências que continuam fazendo sentido.'],
  ]
  return <main className="about-page">
    <Grid />
    <SiteHeader />
    <section className="about-hero">
      <p className="eyebrow">Haus / Sobre</p>
      <h1><span className="display-line">Design para</span><br /><span className="display-line display-line-muted">deixar marca.</span></h1>
      <p className="about-lede">A Haus é um estúdio independente que transforma estratégia em identidades, experiências e histórias com personalidade.</p>
    </section>
    <section className="about-manifesto">
      <p className="eyebrow">O que fazemos</p>
      <div><p>Trabalhamos perto de pessoas e negócios que acreditam que uma boa ideia merece ganhar uma forma à altura.</p><p>Combinamos pensamento estratégico, cultura visual e tecnologia para criar marcas que se movem com o mundo.</p></div>
    </section>
    <section className="about-services" aria-label="Serviços">
      {services.map((service, index) => <div className="about-service" key={service}><span>0{index + 1}</span><h2>{service}</h2><ArrowUpRight className="about-service-arrow diagonal-arrow" size={24} strokeWidth={1.8} aria-hidden="true" /></div>)}
    </section>
    <TechnologySection />
    <section className="about-process">
      <div><p className="eyebrow">Como trabalhamos</p><h2><span className="display-line">Clareza antes</span><br /><span className="display-line display-line-muted">de tudo.</span></h2></div>
      <div className="process-list">{steps.map(([number, title, text]) => <article key={number}><span>{number}</span><div><h3>{title}</h3><p>{text}</p></div></article>)}</div>
    </section>
    <section className="about-cta"><p className="eyebrow">Tem um projeto?</p><h2><span className="display-line">Vamos conversar</span><br /><span className="display-line display-line-muted">sobre ele.</span></h2><a className="case-link" href={sitePath('/contato')}>Entrar em contato <span aria-hidden="true"><ArrowUpRight className="diagonal-arrow" size={18} strokeWidth={1.8} /></span></a></section>
    <Footer />
  </main>
}

function Admin() {
  const [cards, setCards] = useState(loadCards); const [settings, setSettings] = useState(() => load('haus-settings', defaultSettings)); const [saved, setSaved] = useState(false)
  const save = () => { localStorage.setItem('haus-cards', JSON.stringify(cards)); localStorage.setItem('haus-settings', JSON.stringify(settings)); setSaved(true); setTimeout(() => setSaved(false), 1800) }
  const reset = () => { setCards(defaultCards); setSettings(defaultSettings); localStorage.removeItem('haus-cards'); localStorage.removeItem('haus-settings') }
  const update = (id: string, patch: Partial<Card>) => setCards(cs => cs.map(c => c.id === id ? { ...c, ...patch } : c))
  return <div className="admin-shell"><div className="admin-top"><Logo /><a href={sitePath('/')}>Voltar para o site</a></div><div className="admin-content"><div className="admin-heading"><p className="eyebrow">Haus / Admin</p><h1>ParallaxMarquee</h1><p>Gerencie os projetos e o movimento da Home.</p></div><div className="admin-grid"><section className="panel"><h2>Cards</h2>{cards.map(c => <div className="card-row" key={c.id}><img src={assetPath(c.image)} alt="" loading="lazy" decoding="async" /><label><span>{c.id} — título</span><input value={c.title} onChange={e => update(c.id, { title: e.target.value })} /></label><label><span>Profundidade</span><input type="number" value={c.depth} onChange={e => update(c.id, { depth: Number(e.target.value) })} /></label><button className={c.active ? 'toggle active' : 'toggle'} onClick={() => update(c.id, { active: !c.active })}>{c.active ? 'Ativo' : 'Off'}</button></div>)}</section><section className="panel settings"><h2>Animação</h2><label><span>Velocidade <b>{settings.speed}</b></span><input type="range" min="0" max="5" step="0.1" value={settings.speed} onChange={e => setSettings({ ...settings, speed: Number(e.target.value) })} /></label><label><span>Direção</span><select value={settings.direction} onChange={e => setSettings({ ...settings, direction: e.target.value as Settings['direction'] })}><option value="left">Esquerda</option><option value="right">Direita</option></select></label><label><span>Largura <b>{settings.cardWidth}px</b></span><input type="range" min="220" max="520" value={settings.cardWidth} onChange={e => setSettings({ ...settings, cardWidth: Number(e.target.value) })} /></label><label><span>Altura <b>{settings.cardHeight}px</b></span><input type="range" min="150" max="320" value={settings.cardHeight} onChange={e => setSettings({ ...settings, cardHeight: Number(e.target.value) })} /></label><label className="check"><input type="checkbox" checked={settings.flow} onChange={e => setSettings({ ...settings, flow: e.target.checked })} /> Flow vertical</label><label className="check"><input type="checkbox" checked={settings.wheel} onChange={e => setSettings({ ...settings, wheel: e.target.checked })} /> Wheel scroll</label><label className="check"><input type="checkbox" checked={settings.dof} onChange={e => setSettings({ ...settings, dof: e.target.checked })} /> Depth of field</label></section></div><div className="admin-actions"><button onClick={reset}>Restaurar padrão</button><button className="primary" onClick={save}>{saved ? 'Salvo ✓' : 'Salvar alterações'}</button></div></div></div>
}

export function App() { const [cards] = useState(loadCards); const [settings] = useState(() => load('haus-settings', defaultSettings)); const path = currentPath(); if (path === '/crm' || path.startsWith('/crm/') || (path.startsWith('/orcamento/') && path !== '/orcamento/') || path.startsWith('/contrato/')) return <CrmRoute />; let content: ReactElement; if (path === '/admin') content = <Admin />; else if (path === '/cases') content = <Cases />; else if (path === '/contato') content = <Contact />; else if (path === '/orcamento' || path === '/orcamento/') content = <BudgetRequest />; else if (path === '/sobre') content = <About />; else content = <Home cards={cards} settings={settings} />; return <><PageTransition />{content}{path !== '/admin' && <FloatingActions />}</> }

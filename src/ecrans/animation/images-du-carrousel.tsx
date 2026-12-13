/**
 * Les images des carrousels « Comment ça marche » (Mode animation) et du déroulé de la page pour la classe, dessinées
 * en SVG avec les couleurs du jeu : elles suivent le thème clair ou sombre, restent nettes à toutes les tailles et ne
 * pèsent presque rien. Purement décoratives (aria-hidden) : le texte de chaque vue dit tout. Les Gestes sont deux
 * vrais Gestes du jeu, sans aucun chiffre : ceux de l'ADEME ne s'écrivent pas à la main.
 */
import type { ReactNode } from 'react'
import { iconeDe } from '../../donnees/icones.ts'

const Image = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 320 180" aria-hidden="true" focusable="false" fontFamily="inherit">
    {children}
  </svg>
)

const Geste = ({ id, x, y, taille }: { id: string; x: number; y: number; taille: number }) => (
  <image href={iconeDe(id)} x={x} y={y} width={taille} height={taille} />
)

/** Les faux traits de texte : on reconnaît un écran du jeu, sans rien avoir à lire. */
const Trait = ({ x, y, largeur, couleur = 'var(--ligne)' }: { x: number; y: number; largeur: number; couleur?: string }) => (
  <rect x={x} y={y} width={largeur} height={5} rx={2.5} fill={couleur} />
)

/** Un Duel sur l'écran commun : deux cartes l'une sous l'autre, « VS » au milieu. */
function DuelMiniature({ x, y, echelle = 1 }: { x: number; y: number; echelle?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${echelle})`}>
      {[0, 44].map((haut, i) => (
        <g key={haut}>
          <rect x={0} y={haut} width={136} height={38} rx={7} fill="var(--carte)" stroke="var(--ligne)" strokeWidth={1.5} />
          <Geste id={i === 0 ? 'jean' : 'paris-marseille-tgv'} x={8} y={haut + 7} taille={24} />
          <Trait x={42} y={haut + 11} largeur={62} couleur="var(--encre)" />
          <Trait x={42} y={haut + 22} largeur={44} couleur="var(--discret)" />
        </g>
      ))}
      <circle cx={68} cy={41} r={10} fill="var(--encre)" />
      <text x={68} y={44.5} textAnchor="middle" fontSize={9} fontWeight={900} fill="var(--fond)">
        VS
      </text>
    </g>
  )
}

/** 1. L'écran commun : un grand écran, et à côté un téléphone posé en paysage. */
export const ImageEcran = () => (
  <Image>
    <rect x={30} y={12} width={186} height={118} rx={8} fill="var(--encre)" />
    <rect x={36} y={18} width={174} height={106} rx={4} fill="var(--fond)" />
    <DuelMiniature x={55} y={30} />
    <path d="M123 130v20M92 154h62" stroke="var(--encre)" strokeWidth={6} strokeLinecap="round" />
    <rect x={204} y={100} width={96} height={54} rx={8} fill="var(--encre)" stroke="var(--fond)" strokeWidth={3} />
    <rect x={214} y={106} width={76} height={42} rx={3} fill="var(--fond)" />
    <DuelMiniature x={224} y={110} echelle={0.41} />
  </Image>
)

/** Les cases d'un QR code de dessin : trois grands repères et quelques cases. Il ne se scanne pas. */
const CASES = ['0 8', '2 9', '4 8', '8 0', '9 2', '8 4', '8 8', '10 9', '9 11', '12 8', '14 10', '11 13', '13 12', '8 13', '14 14', '10 6', '12 10', '6 10', '9 14']
const QrDessine = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x={-8} y={-8} width={106} height={106} rx={8} fill="#fff" stroke="var(--ligne)" />
    <g fill="#111" transform="scale(6)">
      {[
        [0, 0],
        [10, 0],
        [0, 10],
      ].map(([cx, cy]) => (
        <path key={`${cx}-${cy}`} fillRule="evenodd" d={`M${cx} ${cy}h5v5h-5zM${cx + 1} ${cy + 1}v3h3v-3zM${cx + 1.75} ${cy + 1.75}h1.5v1.5h-1.5z`} />
      ))}
      {CASES.map((c) => (
        <path key={c} d={`M${c}h1v1h-1z`} />
      ))}
    </g>
  </g>
)

/** 2. Le QR code, et un téléphone où l'on tape son pseudo. */
export const ImageRejoindre = () => (
  <Image>
    <QrDessine x={40} y={45} />
    <path d="M150 90h26m-9-9 9 9-9 9" fill="none" stroke="var(--marque)" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
    <rect x={192} y={8} width={88} height={164} rx={14} fill="var(--encre)" />
    <rect x={198} y={16} width={76} height={148} rx={8} fill="var(--fond)" />
    <text x={236} y={50} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--encre)">
      Ton pseudo
    </text>
    <rect x={206} y={60} width={60} height={24} rx={6} fill="var(--carte)" stroke="var(--marque)" strokeWidth={2} />
    <text x={212} y={76} fontSize={11} fill="var(--encre)">
      Camille
    </text>
    <rect x={206} y={98} width={60} height={24} rx={12} fill="var(--marque)" />
    <text x={236} y={114} textAnchor="middle" fontSize={10} fontWeight={700} fill="var(--sur-marque)">
      Rejoindre
    </text>
  </Image>
)

/** 3. La réponse révélée : le bon Geste s'allume, avec la part de la salle et le détail des émissions. */
export const ImageDuel = () => (
  <Image>
    {[
      { id: 'jean', haut: 10, bon: true, part: 96 },
      { id: 'paris-marseille-tgv', haut: 70, bon: false, part: 42 },
    ].map(({ id, haut, bon, part }) => (
      <g key={id}>
        <rect x={40} y={haut} width={240} height={52} rx={10} fill="var(--carte)" stroke={bon ? 'var(--bon)' : 'var(--ligne)'} strokeWidth={bon ? 3 : 1.5} />
        <Geste id={id} x={52} y={haut + 9} taille={34} />
        <Trait x={98} y={haut + 14} largeur={84} couleur="var(--encre)" />
        <rect x={98} y={haut + 30} width={140} height={9} rx={4.5} fill="var(--ligne)" />
        <rect x={98} y={haut + 30} width={part} height={9} rx={4.5} fill={bon ? 'var(--bon)' : 'var(--discret)'} />
        {bon && (
          <path d={`M252 ${haut + 25}l6 7 11-13`} fill="none" stroke="var(--bon)" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        )}
      </g>
    ))}
    <rect x={82} y={136} width={156} height={30} rx={15} fill="none" stroke="var(--marque)" strokeWidth={2.5} />
    <text x={160} y={155.5} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--marque)">
      Le détail des émissions
    </text>
  </Image>
)

/** 4. Le podium, avec les trois médailles. */
export const ImagePodium = () => (
  <Image>
    {[
      { x: 54, haut: 92, medaille: '🥈', rang: 2 },
      { x: 126, haut: 62, medaille: '🥇', rang: 1 },
      { x: 198, haut: 112, medaille: '🥉', rang: 3 },
    ].map(({ x, haut, medaille, rang }) => (
      <g key={rang}>
        <text x={x + 34} y={haut - 12} textAnchor="middle" fontSize={34}>
          {medaille}
        </text>
        <path d={`M${x} 166V${haut + 8}a8 8 0 0 1 8-8h52a8 8 0 0 1 8 8V166z`} fill={rang === 1 ? 'var(--marque)' : 'var(--discret)'} />
        <text x={x + 34} y={haut + 34} textAnchor="middle" fontSize={22} fontWeight={800} fill={rang === 1 ? 'var(--sur-marque)' : 'var(--fond)'}>
          {rang}
        </text>
      </g>
    ))}
    <path d="M40 168h240" stroke="var(--encre)" strokeWidth={4} strokeLinecap="round" />
  </Image>
)

/**
 * Une personne de la salle, vue de face : la tête, les épaules et, si elle vote, un bras levé (la main de la couleur
 * de son camp).
 */
function Personne({ x, y, couleur, bras = false }: { x: number; y: number; couleur: string; bras?: boolean }) {
  return (
    <g>
      {bras && (
        <>
          <path d={`M${x + 9} ${y + 18}L${x + 17} ${y - 10}`} stroke={couleur} strokeWidth={6} strokeLinecap="round" />
          <circle cx={x + 18} cy={y - 14} r={5} fill={couleur} />
        </>
      )}
      <circle cx={x} cy={y} r={10} fill="var(--discret)" />
      <path d={`M${x - 16} ${y + 40}v-12a14 14 0 0 1 14-14h4a14 14 0 0 1 14 14v12z`} fill={couleur} />
    </g>
  )
}

/** Un Duel projeté, ses deux Gestes côte à côte (pour voter « à gauche » ou « à droite »). */
function DuelCoteACote({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={0} y={0} width={180} height={66} rx={8} fill="var(--encre)" />
      <rect x={5} y={5} width={170} height={56} rx={4} fill="var(--fond)" />
      {[
        { id: 'jean', gauche: 12 },
        { id: 'paris-marseille-tgv', gauche: 96 },
      ].map(({ id, gauche }) => (
        <g key={id}>
          <rect x={gauche} y={12} width={72} height={42} rx={6} fill="var(--carte)" stroke="var(--ligne)" strokeWidth={1.5} />
          <Geste id={id} x={gauche + 24} y={16} taille={24} />
          <Trait x={gauche + 12} y={44} largeur={48} couleur="var(--encre)" />
        </g>
      ))}
      <circle cx={90} cy={33} r={9} fill="var(--encre)" />
      <text x={90} y={36.5} textAnchor="middle" fontSize={8} fontWeight={900} fill="var(--fond)">
        VS
      </text>
    </g>
  )
}

/** Le vote de la classe, sans téléphone : chacun lève la main, ou se range du côté de la salle de son geste. */
export const ImageVote = () => (
  <Image>
    <DuelCoteACote x={70} y={6} />
    <path d="M160 96v80" stroke="var(--ligne)" strokeWidth={2} strokeDasharray="5 5" />
    {/* Le camp de gauche lève la main ; celui de droite attend, mains baissées. Un peu d'air de chaque côté du pointillé. */}
    {[36, 78, 120].map((x) => (
      <Personne key={x} x={x} y={126} couleur="var(--marque)" bras />
    ))}
    {[200, 250].map((x) => (
      <Personne key={x} x={x} y={126} couleur="var(--ligne)" />
    ))}
  </Image>
)

/** Une bulle de parole, avec sa pointe vers la personne qui parle. */
function Bulle({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 8a8 8 0 0 1 8-8h48a8 8 0 0 1 8 8v26a8 8 0 0 1-8 8h-18l-8 10-4-10h-18a8 8 0 0 1-8-8z" fill="var(--carte)" stroke="var(--ligne)" strokeWidth={1.5} />
      {children}
    </g>
  )
}

/** Le débat, après le dernier duel : une question, un geste dont on reparle, un « ah ! ». */
export const ImageDebat = () => (
  <Image>
    <Bulle x={30} y={14}>
      <text x={32} y={31} textAnchor="middle" fontSize={24} fontWeight={900} fill="var(--marque)">
        ?
      </text>
    </Bulle>
    <Bulle x={128} y={4}>
      <Geste id="jean" x={18} y={6} taille={28} />
    </Bulle>
    <Bulle x={226} y={14}>
      <text x={32} y={31} textAnchor="middle" fontSize={24} fontWeight={900} fill="var(--marque)">
        !
      </text>
    </Bulle>
    {[70, 160, 250].map((x) => (
      <Personne key={x} x={x} y={100} couleur="var(--marque)" />
    ))}
    <rect x={20} y={150} width={280} height={8} rx={4} fill="var(--ligne)" />
  </Image>
)

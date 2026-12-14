import { IconName, Shape, SHAPES } from './icons'

interface IconProps {
  name: IconName
  className?: string
}

/** Decorative inline icon. Colour follows the surrounding text colour through currentColor. */
export function Icon({ name, className = 'icon' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {SHAPES[name].map((shape) => (
        <ShapeNode key={JSON.stringify(shape)} shape={shape} />
      ))}
    </svg>
  )
}

function ShapeNode({ shape }: { shape: Shape }) {
  switch (shape.tag) {
    case 'path':
      return <path {...shape.attrs} />
    case 'circle':
      return <circle {...shape.attrs} />
    case 'line':
      return <line {...shape.attrs} />
    case 'polyline':
      return <polyline {...shape.attrs} />
  }
}

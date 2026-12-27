import styles from './logo.module.scss'

export type LogoSize = 24 | 32 | 48

interface LogoProps {
  size: LogoSize
}

/**
 * Brand logo for extension pages. Both variants are rendered and CSS shows the one that matches the resolved theme
 * (see settings.css). Pages sit one folder below the icon set, hence the ../ prefix.
 */
export function Logo({ size }: LogoProps) {
  const dimensions = { width: size, height: size }

  return (
    <span className={styles['logo']} aria-hidden="true">
      <img className={styles['logo-light']} {...dimensions} alt="" src="../icons/light/logo.svg" />
      <img className={styles['logo-dark']} {...dimensions} alt="" src="../icons/dark/logo.svg" />
    </span>
  )
}

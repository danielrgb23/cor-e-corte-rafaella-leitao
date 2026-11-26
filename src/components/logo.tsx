/**
 * Logo do salão (public/brand/logo.png, fundo transparente). A imagem serve de máscara e a cor vem do CSS
 * (currentColor): dourado original no fundo escuro, dourado mais fundo no claro.
 */
export function Logo({ className = "" }: { className?: string }) {
  return <span className={`logo ${className}`.trim()} role="img" aria-label="Rafaella Leitão · Care & Beauty" />;
}

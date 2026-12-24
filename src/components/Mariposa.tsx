/** La mariposa verde, con un ala en cada mitad para que pueda moverlas de vez en cuando. */
export default function Mariposa({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden className={`mariposa ${className}`}>
      <span className="ala ala-izquierda" />
      <span className="ala ala-derecha" />
    </span>
  );
}

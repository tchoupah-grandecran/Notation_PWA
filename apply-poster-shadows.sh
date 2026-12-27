#!/usr/bin/env sh
# À lancer depuis la racine du projet : sh apply-poster-shadows.sh
set -e
FILE="src/index.css"
MARK="PATCH poster-shadows"

[ -f "$FILE" ] || { echo "Introuvable : $FILE"; exit 1; }
grep -q "$MARK" "$FILE" && { echo "Patch déjà appliqué."; exit 0; }

cat >> "$FILE" <<'CSS'


/* ── PATCH poster-shadows ──────────────────────────────────────
   Le cadre porte l'ombre, son premier enfant (l'affiche) porte
   les encoches : drop-shadow suit alors la découpe.
   ─────────────────────────────────────────────────────────────── */
.ticket-posters .aspect-\[2\/3\],
.ticket-posters [style*="aspect-ratio: 2 / 3"] {
  -webkit-mask: none;
  mask: none;
  background: transparent;
  box-shadow: none;
  filter: drop-shadow(0 0 9px rgba(0, 0, 0, .28));
}

.ticket-posters .aspect-\[2\/3\] > :first-child,
.ticket-posters [style*="aspect-ratio: 2 / 3"] > :first-child {
  --notch: clamp(7px, 2.2vw, 14px);
  --cut: radial-gradient(circle at 0 75%, transparent var(--notch), #000 calc(var(--notch) + .5px));
  --cut-r: radial-gradient(circle at 100% 75%, transparent var(--notch), #000 calc(var(--notch) + .5px));
  -webkit-mask: var(--cut) left / 51% 100% no-repeat, var(--cut-r) right / 51% 100% no-repeat;
  mask: var(--cut) left / 51% 100% no-repeat, var(--cut-r) right / 51% 100% no-repeat;
}

/* Évite que les parents coupent l'ombre */
.ticket-posters .overflow-x-auto:has(.aspect-\[2\/3\]) {
  padding: 12px;
  margin: -12px;
}
.ticket-posters button.grid.overflow-hidden:has(.aspect-\[2\/3\]) {
  overflow: visible;
}
CSS

echo "Patch appliqué à $FILE"
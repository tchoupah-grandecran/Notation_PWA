import { readFileSync, writeFileSync } from 'node:fs';

const path = 'src/pages/Community.jsx';
const original = readFileSync(path, 'utf8');
const eol = original.includes('\r\n') ? '\r\n' : '\n';
let code = original.replace(/\r\n/g, '\n');

const patch = (label, search, replacement) => {
  const parts = code.split(search);
  if (parts.length !== 2) {
    console.error(`${label} : ${parts.length - 1} occurrence(s) au lieu de 1. Fichier non modifié.`);
    process.exit(1);
  }
  code = parts.join(replacement);
};

patch(
  'Import',
  "import { Check, Copy, Film, Share2, UserPlus, Users, X } from 'lucide-react';",
  "import { ArrowLeftRight, Check, Copy, Film, Newspaper, Share2, UserPlus, Users, X } from 'lucide-react';",
);

patch('Onglet Fil', "{ id: 'activity', label: 'Fil' },", "{ id: 'activity', label: 'Fil', Icon: Newspaper },");
patch('Onglet Comparer', "{ id: 'compare', label: 'Comparer' },", "{ id: 'compare', label: 'Comparer', Icon: ArrowLeftRight },");

patch('Props', 'onInviteConsumed, onHeaderRight }', 'onInviteConsumed, onHeaderTitle, onHeaderRight }');

patch(
  'Titre',
  '  useEffect(() => {\n    onHeaderRight?.(',
  `  useEffect(() => {
    onHeaderTitle?.(activeSubTab === 'compare' ? 'Comparaison' : 'Activité');
  }, [activeSubTab, onHeaderTitle]);

  useEffect(() => {
    onHeaderRight?.(`,
);

const toggle = code.match(/\{SUB_TABS\.map\(\(\{ id, label \}\) => \{[\s\S]*?\n {8}\}\)\}/);
if (!toggle) {
  console.error('Toggle introuvable. Fichier non modifié.');
  process.exit(1);
}

patch(
  'Toggle',
  toggle[0],
  `{SUB_TABS.map(({ id, label, Icon }) => {
          const isActive = activeSubTab === id;
          return (
            <button
              key={id}
              id={\`community-tab-\${id}\`}
              type="button"
              role="tab"
              aria-label={label}
              title={label}
              aria-selected={isActive}
              aria-controls={\`community-panel-\${id}\`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onSelectSubTab(id)}
              className="relative flex h-[30px] w-[30px] items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
              style={{
                background: isActive ? 'color-mix(in srgb, var(--theme-text) 15%, transparent)' : 'transparent',
                color: isActive ? 'var(--theme-text)' : 'color-mix(in srgb, var(--theme-text) 62%, transparent)',
              }}
            >
              <Icon size={15} aria-hidden="true" />
            </button>
          );
        })}`,
);

writeFileSync(path, code.replace(/\n/g, eol));
console.log('Community.jsx mis à jour.');
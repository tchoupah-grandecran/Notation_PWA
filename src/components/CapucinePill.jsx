export function CapucinePill({ compact = false, className = '' }) {
  return (
    <span className={`film-pill border border-gray-100 bg-white font-outfit font-black uppercase tracking-wider text-[#800020] shadow-sm ${compact ? 'film-pill-compact' : ''} ${className}`}>
      <img
        src="https://i.imgur.com/lg1bkrO.png"
        className={compact ? 'h-2.5 w-2.5 object-contain' : 'h-3 w-3 object-contain'}
        alt=""
      />
      Capucines
    </span>
  );
}

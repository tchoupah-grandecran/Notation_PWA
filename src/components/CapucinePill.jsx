export function CapucinePill({ compact = false, className = '' }) {
  return (
    <span className={`inline-flex w-fit shrink-0 items-center rounded-full border border-gray-100 bg-white shadow-sm ${compact ? 'gap-1 px-2 py-1' : 'gap-1.5 px-3 py-1'} ${className}`}>
      <img
        src="https://i.imgur.com/lg1bkrO.png"
        className={compact ? 'h-2.5 w-2.5 object-contain' : 'h-3 w-3 object-contain'}
        alt=""
      />
      <span className={`font-black uppercase tracking-wider text-[#800020] ${compact ? 'text-[7px]' : 'text-[9px]'}`}>
        Capucines
      </span>
    </span>
  );
}

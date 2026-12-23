export function ResearchArt() {
  return <svg className="research-art" viewBox="0 0 420 290" role="img" aria-label="Illustration of a legal document and courthouse">
    <defs>
      <linearGradient id="paper" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff"/><stop offset="1" stopColor="#e6efff"/></linearGradient>
      <pattern id="dots" width="15" height="15" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="#8eacd9" opacity=".45"/></pattern>
    </defs>
    <rect x="15" y="15" width="390" height="258" rx="30" fill="url(#dots)"/>
    <circle cx="224" cy="141" r="119" fill="#d9e7ff"/>
    <circle cx="224" cy="141" r="105" fill="none" stroke="#b9d0f5" strokeWidth="1.5"/>
    <path d="M42 235H380" stroke="#9bb7e4" strokeWidth="2"/>
    <g transform="translate(81 55) rotate(-9 90 100)">
      <rect x="8" y="10" width="157" height="190" rx="9" fill="#a8c1e9"/>
      <rect width="157" height="190" rx="9" fill="url(#paper)" stroke="#87a8dc" strokeWidth="1.5"/>
      <path d="M20 22h48M20 32h76" stroke="#83a6d9" strokeWidth="4" strokeLinecap="round"/>
      <path d="M20 52h115M20 63h115M20 74h94M20 137h115M20 148h105M20 159h80" stroke="#b7cae7" strokeWidth="3" strokeLinecap="round"/>
      <rect x="19" y="88" width="118" height="35" rx="4" fill="#d7e6ff"/>
      <path d="M28 99h96M28 109h73" stroke="#7299d3" strokeWidth="3" strokeLinecap="round"/>
    </g>
    <g transform="translate(218 101)">
      <path d="M0 38L70 0l70 38z" fill="#f8fbff" stroke="#567db9" strokeWidth="2.5" strokeLinejoin="round"/>
      <path d="M17 33L70 9l53 24z" fill="#c5d9fa" stroke="#88a8dc" strokeWidth="1.5"/>
      <rect x="5" y="38" width="130" height="9" rx="2" fill="#e9f2ff" stroke="#567db9" strokeWidth="2"/>
      {[17,42,67,92,117].map(x=><g key={x}><rect x={x} y="48" width="10" height="54" rx="2" fill="#f5f9ff" stroke="#678bc3" strokeWidth="1.7"/><path d={`M${x+5} 53v43`} stroke="#bdd0ec" strokeWidth="2"/></g>)}
      <rect x="6" y="102" width="129" height="8" rx="2" fill="#e9f2ff" stroke="#567db9" strokeWidth="2"/>
      <rect x="0" y="110" width="141" height="9" rx="2" fill="#c3d7f7" stroke="#567db9" strokeWidth="2"/>
    </g>
    <g transform="translate(311 48)"><circle r="20" fill="#fff" stroke="#a1bde8" strokeWidth="1.5"/><path d="M-9 0l6 6L10-7" fill="none" stroke="#3868ae" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></g>
    <path d="M48 91v12m-6-6h12M364 169v10m-5-5h10" stroke="#789bd1" strokeWidth="2" strokeLinecap="round"/>
  </svg>;
}

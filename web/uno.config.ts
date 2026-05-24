import { defineConfig, presetUno, presetTypography } from 'unocss'

// Minimalist thin-line Tachyons color palette
const colors = {
  blue: '#357edd',
  'dark-blue': '#00449e',
  gray: '#777',
  'dark-gray': '#333',
  'light-gray': '#eee',
  'near-white': '#f4f4f4',
  'light-silver': '#aaa',
  green: '#19a974',
  red: '#e7040f',
  orange: '#ff6300',
  'light-yellow': '#fbf1a9',
  'light-red': '#ffdfdf',
  'light-green': '#e8fdf5',
}

const tachyonsSpacing: Record<string, string> = { '0':'0','1':'.25rem','2':'.5rem','3':'1rem','4':'1.5rem','5':'2rem','6':'4rem','7':'8rem' }
const tachyonsFont: Record<string, string> = { '1':'3rem','2':'2.25rem','3':'1.5rem','4':'1.25rem','5':'1rem','6':'.875rem','7':'.75rem' }
const tachyonsSize: Record<string, string> = { '1':'1rem','2':'2rem','3':'4rem','4':'8rem','5':'16rem' }

export default defineConfig({
  presets: [presetUno(), presetTypography()],
  safelist: [
    // Spacing
    ...Array.from({length:8},(_,i)=>[`pa${i}`,`pt${i}`,`pb${i}`,`pl${i}`,`pr${i}`,`ph${i}`,`pv${i}`,`ma${i}`,`mt${i}`,`mb${i}`,`ml${i}`,`mr${i}`]).flat(),
    // Font
    ...'1234567'.split('').map(s=>`f${s}`),
    ...'123456789'.split('').map(s=>`fw${s}`),
    // Sizing
    ...'12345'.split('').map(s=>`w${s}`), ...'12345'.split('').map(s=>`h${s}`),
    ...'123456789'.split('').map(s=>`mw${s}`),
    // Colors bg
    ...Object.keys(colors).map(c=>`bg-${c}`),
    // Colors text
    ...Object.keys(colors),
    // Hover bg
    ...Object.keys(colors).map(c=>`hover-bg-${c}`),
    // Borders
    'ba','bt','bb','bl','br','bn',
    ...Object.keys(colors).map(c=>`b--${c}`),
    // Radius
    'br0','br1','br2','br3','br4','br-pill',
    // Display
    'db','dib','di','dn',
    // Misc
    'pointer','w-100','h-100',
    'aspect-ratio--16x9','aspect-ratio--4x3','aspect-ratio--1x1',
    'line-clamp-2','line-clamp-3',
    'dim','disabled-bg-gray','disabled-o-50',
    'mt-auto',
    // Standard utils for layout
    'flex','flex-col','flex-row','flex-wrap','items-center','items-start','items-end',
    'justify-center','justify-between','justify-start','justify-end',
    'relative','absolute','fixed','sticky',
    'overflow-hidden','overflow-auto','overflow-scroll',
    'gap-1','gap-2','gap-3','gap-4',
    'truncate','shadow-md','shadow-sm','shadow-lg',
    'z-1','z-10','z-20','z-50',
    'transition-colors','transition-transform','transition-opacity',
    'hover:opacity-100',
  ],
  rules: [
    [/^pa([0-7])$/, ([,s]) => ({ padding: tachyonsSpacing[s] })],
    [/^pt([0-7])$/, ([,s]) => ({ 'padding-top': tachyonsSpacing[s] })],
    [/^pb([0-7])$/, ([,s]) => ({ 'padding-bottom': tachyonsSpacing[s] })],
    [/^pl([0-7])$/, ([,s]) => ({ 'padding-left': tachyonsSpacing[s] })],
    [/^pr([0-7])$/, ([,s]) => ({ 'padding-right': tachyonsSpacing[s] })],
    [/^ph([0-7])$/, ([,s]) => ({ 'padding-left': tachyonsSpacing[s], 'padding-right': tachyonsSpacing[s] })],
    [/^pv([0-7])$/, ([,s]) => ({ 'padding-top': tachyonsSpacing[s], 'padding-bottom': tachyonsSpacing[s] })],
    [/^ma([0-7])$/, ([,s]) => ({ margin: tachyonsSpacing[s] })],
    [/^mt([0-7])$/, ([,s]) => ({ 'margin-top': tachyonsSpacing[s] })],
    [/^mb([0-7])$/, ([,s]) => ({ 'margin-bottom': tachyonsSpacing[s] })],
    [/^ml([0-7])$/, ([,s]) => ({ 'margin-left': tachyonsSpacing[s] })],
    [/^mr([0-7])$/, ([,s]) => ({ 'margin-right': tachyonsSpacing[s] })],
    [/^f([1-7])$/, ([,s]) => ({ 'font-size': tachyonsFont[s] })],
    [/^fw([1-9])$/, ([,s]) => ({ 'font-weight': `${Number(s)*100}` })],
    [/^w([1-5])$/, ([,s]) => ({ width: tachyonsSize[s] })],
    [/^h([1-5])$/, ([,s]) => ({ height: tachyonsSize[s] })],
    [/^mw([1-9])$/, ([,s]) => ({ 'max-width': `${Number(s)}rem` })],
    [/^bg-(.+)$/, ([,c]) => { const clr = colors[c as keyof typeof colors]; if (clr) return { 'background-color': clr } }],
    [/^(dark-gray|light-silver|near-white|light-gray|dark-blue|light-yellow|light-red|light-green)$/, ([,c]) => { const clr = colors[c as keyof typeof colors]; if (clr) return { color: clr } }],
    ['ba', { border: '1px solid' }], ['bt', { 'border-top': '1px solid' }], ['bb', { 'border-bottom': '1px solid' }],
    ['bl', { 'border-left': '1px solid' }], ['br', { 'border-right': '1px solid' }], ['bn', { border: 'none' }],
    [/^b--(.+)$/, ([,c]) => { const clr = colors[c as keyof typeof colors]; if (clr) return { 'border-color': clr } }],
    ['br0', { 'border-radius': '0' }], ['br1', { 'border-radius': '.125rem' }], ['br2', { 'border-radius': '.5rem' }],
    ['br3', { 'border-radius': '1rem' }], ['br4', { 'border-radius': '2rem' }], ['br-pill', { 'border-radius': '9999px' }],
    ['db', { display: 'block' }], ['dib', { display: 'inline-block' }], ['di', { display: 'inline' }], ['dn', { display: 'none' }],
    ['pointer', { cursor: 'pointer' }],
    ['w-100', { width: '100%' }], ['h-100', { height: '100%' }],
    ['aspect-ratio--16x9', { 'aspect-ratio': '16/9' }], ['aspect-ratio--4x3', { 'aspect-ratio': '4/3' }], ['aspect-ratio--1x1', { 'aspect-ratio': '1/1' }],
    ['line-clamp-2', { display: '-webkit-box', '-webkit-line-clamp': '2', '-webkit-box-orient': 'vertical', overflow: 'hidden' }],
    ['line-clamp-3', { display: '-webkit-box', '-webkit-line-clamp': '3', '-webkit-box-orient': 'vertical', overflow: 'hidden' }],
    ['disabled-bg-gray', { '&:disabled': { background: colors.gray } }],
    ['disabled-o-50', { '&:disabled': { opacity: '0.5' } }],
  ],
  shortcuts: [['dim', 'opacity-70 hover:opacity-100 transition-opacity']],
  preflights: [{
    getCSS: () => `
      .hover-bg-light-yellow:hover{background-color:${colors['light-yellow']}}
      .hover-bg-light-red:hover{background-color:${colors['light-red']}}
      .hover-bg-light-green:hover{background-color:${colors['light-green']}}
      .hover-bg-dark-blue:hover{background-color:${colors['dark-blue']}}
      .hover-bg-blue:hover{background-color:${colors.blue}}
    `,
  }],
})

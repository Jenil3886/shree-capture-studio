const paths = {
  trash: 'M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
  database:
    'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0 M4 6v12a8 3 0 0 0 16 0V6 M4 12a8 3 0 0 0 16 0',
  studio: 'M3 21h18 M5 21V4h9v17 M14 10h5v11 M8 8h3 M8 12h3 M8 16h3',
  package: 'M12 2l9 5v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10 M7 5l9 5',
  appearance:
    'M12 3a9 9 0 1 0 0 18c2 0 3-2 2-4s1-3 3-3h1c5 0 4-11-6-11z M7 11h.5 M10 7h.5 M15 7h.5 M17 10h.5',
  dashboard: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  enquiry: 'M4 4h16v12H8l-4 4z M8 8h8 M8 12h5',
  clients:
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M16 3a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-3.9 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  estimate: 'M5 3h10l4 4v14H5z M9 11h6 M9 15h6 M9 7h2',
  booking: 'M4 5h16v16H4z M8 3v4 M16 3v4 M4 11h16 M8 15l2 2 5-3',
  assignment: 'M5 5h14v16H5z M9 3h6v4H9z M8 13l3 3 5-6',
  video: 'M4 5h12v14H4z M16 10l5-3v10l-5-3z M7 9h6 M7 13h4',
  clapperboard: 'M3 11h18v9H3z M3 11l-1-4 17-4 1 4z M6 6l3 4 M13 4l3 4 M8 15h8',
  album: 'M5 3h14v18H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M7 3v18 M10 8h6v5h-6z',
  percent:
    'M5 19L19 5 M9 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M19 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  share: 'M12 15V3 M8 7l4-4 4 4 M5 11H3v10h18V11h-2',
  send: 'M3 11l18-8-6 18-4-8z M11 13l6-6',
  progress: 'M12 3a9 9 0 1 1-9 9 M12 3v9h9',
  archive: 'M3 4h18v4H3z M5 8v12h14V8 M10 12h4',
  more: 'M5 12h.01 M12 12h.01 M19 12h.01',
  team: 'M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M2 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2 M17 5a3 3 0 0 1 0 6 M18 14q4 1 4 6',
  creditCard: 'M3 6h18v13H3z M3 10h18 M7 15h4',
  wallet: 'M4 6h16v14H4z M4 6l2-3h12 M16 13h4 M16 13a1 1 0 1 0 0 .01',
  receipt: 'M5 3h14v18l-3-2-4 2-4-2-3 2z M9 7h6 M9 11h6 M9 15h3',
  chart: 'M4 3v18h17 M8 16l4-5 4 2 5-7',
  shield: 'M12 3l8 3v5c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6z M9 12l2 2 4-4',
  camera: 'M4 7h3l2-3h6l2 3h3v13H4z M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  drone:
    'M12 10v4 M10 12h4 M6 6l4 4 M18 6l-4 4 M6 18l4-4 M18 18l-4-4 M5 5h2v2H5z M17 5h2v2h-2z M5 17h2v2H5z M17 17h2v2h-2z',
  calendarCheck: 'M4 5h16v16H4z M8 3v4 M16 3v4 M4 11h16 M8 16l2 2 5-4',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M12 6v6l4 2',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0z M12 10a2.5 2.5 0 1 0 0-.01',
  mail: 'M3 5h18v14H3z M3 6l9 7 9-7',
  lock: 'M5 11h14v10H5z M8 11V7a4 4 0 1 1 8 0v4 M12 15v2',
  eyeOff:
    'M3 3l18 18 M10 5.2l2-.2c6.4 0 10 7 10 7a17 17 0 0 1-3 3.7 M6 6.8C3.4 8.9 2 12 2 12s3.6 7 10 7a10 10 0 0 0 5.2-1.5 M10 10a2.8 2.8 0 0 0 4 4',
  phone: 'M6 3h12v18H6z M10 18h4',
  coins:
    'M12 7c4.4 0 8-1.3 8-3s-3.6-3-8-3-8 1.3-8 3 3.6 3 8 3z M4 4v5c0 1.7 3.6 3 8 3 1.5 0 2.9-.2 4.1-.5 M20 4v4 M4 9v5c0 1.7 3.6 3 8 3 1.1 0 2.2-.1 3.2-.3 M20 9v4 M4 14v5c0 1.7 3.6 3 8 3 1.5 0 2.9-.2 4.1-.5',
  history: 'M3 11a9 9 0 1 1 2 7 M3 5v6h6 M12 7v5l4 2',
  settings:
    'M12 3v3 M12 18v3 M3 12h3 M18 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  calendar: 'M4 5h16v15H4z M8 3v4 M16 3v4 M4 10h16 M8 14h3',
  inbox: 'M4 5h16v12H8l-4 3z M8 9h8 M8 13h5',
  payment: 'M3 6h18v13H3z M3 10h18 M7 15h4',
  balance: 'M12 3v9 M8 8l4 4 4-4 M4 13v6h16v-6',
  delivery: 'M4 7l3-3h10l3 3v13H4z M4 7h16 M9 13l2 2 4-4',
  photos: 'M4 4h16v16H4z M4 16l5-5 4 4 3-3 4 4 M15 8h.01',
  website: 'M4 5h16v14H4z M4 9h16 M7 7h.01 M10 7h.01',
  arrow: 'M5 12h14 M13 6l6 6-6 6',
  external: 'M7 17L17 7 M7 7h10v10',
  success: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M8 12l3 3 5-6',
  check: 'M5 12l4 4L19 6',
  plus: 'M12 5v14 M5 12h14',
  edit: 'M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z',
  close: 'M18 6L6 18 M6 6l12 12',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
  printer: 'M6 9V3h12v6 M6 18H4V9h16v9h-2 M6 14h12v7H6z M17 12h.01',
  download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3',
  save: 'M5 3h12l4 4v14H3V3z M7 3v6h10V3 M7 21v-7h10v7',
  menu: 'M4 6h16 M4 12h16 M4 18h16',
  failure: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 7v6 M12 16v.1',
  logout: 'M10 4H4v16h6 M9 12h12 M17 8l4 4-4 4',
  auth: 'M10 5V3h10v18H10v-2 M3 12h12 M11 8l4 4-4 4',
  member:
    'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2',
  invitation: 'M3 5h18v14H3z M3 6l9 7 9-7',
  session: 'M3 4h18v13H3z M8 21h8 M12 17v4',
  refresh:
    'M20 10a8 8 0 0 0-14-3L3 10m0-6v6h6 M4 14a8 8 0 0 0 14 3l3-3m0 6v-6h-6',
  filter:
    'M3 7h4m5 0h9M3 17h9m5 0h4 M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0 M17 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
  search: 'M16 16l4 4 M18 11a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
} as const;

export type WorkspaceIconName = keyof typeof paths;

export function iconForLabel(label?: string): WorkspaceIconName | undefined {
  if (label === 'Share Package') return 'share';
  const value = label?.toLowerCase() ?? '';
  if (/^est[-–]?\d/.test(value.trim())) return 'estimate';
  if (/duration|start time|end time|deadline/.test(value)) return 'clock';
  if (/venue|location|address/.test(value)) return 'pin';
  if (/email/.test(value)) return 'mail';
  if (/mobile|phone|contact number/.test(value)) return 'phone';
  if (/\bdate\b/.test(value)) return 'calendar';
  if (/team\s*&\s*access|permission|security/.test(value)) return 'shield';
  if (/enquir|follow-up/.test(value)) return 'enquiry';
  if (/crew|team member|users|team costs/.test(value)) return 'team';
  if (/client/.test(value)) return 'member';
  if (/album/.test(value)) return 'album';
  if (/edited photo|images|gallery/.test(value)) return 'photos';
  if (/photograph|camera/.test(value)) return 'camera';
  if (/cinematograph|video/.test(value)) return 'video';
  if (/editing|film|reel/.test(value)) return 'clapperboard';
  if (/deliverable|delivery/.test(value)) return 'delivery';
  if (/drone/.test(value)) return 'drone';
  if (/discount/.test(value)) return 'percent';
  if (/expense|vendor payable/.test(value)) return 'receipt';
  if (/payment|milestone|credit|receipt|invoice|collection|balance/.test(value))
    return 'wallet';
  if (/profit|loss|finance|revenue|report/.test(value)) return 'chart';
  if (/preview|review/.test(value)) return 'eye';
  if (/estimate|quotation|document|terms/.test(value)) return 'estimate';
  if (/setting|configuration/.test(value)) return 'settings';
  if (/activity|history|recent/.test(value)) return 'history';
  if (/assignment/.test(value)) return 'assignment';
  if (/booking/.test(value)) return 'booking';
  if (/event|calendar|upcoming shoot/.test(value)) return 'calendar';
  if (/overview|dashboard/.test(value)) return 'dashboard';
  if (/photo|media|website/.test(value)) return 'photos';
  if (/package/.test(value)) return 'package';
  if (/pricing|price|amount|total|cost/.test(value)) return 'coins';
  return undefined;
}

export function iconForAction(label?: string): WorkspaceIconName | undefined {
  const value = label?.toLowerCase() ?? '';
  if (/^\s*[+×•]/.test(value)) return undefined;
  if (/print/.test(value)) return 'printer';
  if (/download|export/.test(value)) return 'download';
  if (/save|submit/.test(value)) return 'save';
  if (/share|copy.*link/.test(value)) return 'share';
  if (/send|email.*link/.test(value)) return 'send';
  if (/record payment|collect payment/.test(value)) return 'wallet';
  if (/add|new|create/.test(value)) return 'plus';
  if (/edit|change|update/.test(value)) return 'edit';
  if (
    /cancel|close|remove|delete|discard|dismiss|revoke|void|suspend/.test(value)
  )
    return 'close';
  if (/preview|view/.test(value)) return 'eye';
  if (/accept|confirm|approve|issue/.test(value)) return 'success';
  if (/assign/.test(value)) return 'assignment';
  if (/filter/.test(value)) return 'filter';
  if (/search/.test(value)) return 'search';
  if (/refresh|retry/.test(value)) return 'refresh';
  if (/menu/.test(value)) return 'menu';
  if (/sign out|sign in|log out|log in/.test(value)) return 'auth';
  return undefined;
}

export default function WorkspaceIcon({
  name,
  className,
}: {
  name: WorkspaceIconName;
  className?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}

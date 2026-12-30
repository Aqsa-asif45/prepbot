// The icons PrepBot uses, so every page shows the same icon for the same thing.
// Usage: import { PaceIcon } from '../components/icons.js'  then  <PaceIcon className="h-5 w-5" aria-hidden />
// All from Lucide (free, ISC licence). See docs/assets.md.
export {
  // What we measure
  Gauge as PaceIcon,
  MessageCircleMore as FillersIcon,
  Timer as PausesIcon,
  AudioLines as PitchIcon,
  Eye as EyeContactIcon,
  ScanFace as HeadStabilityIcon,
  ClipboardCheck as ContentIcon,
  // Camera and mic permission
  Camera as CameraIcon,
  // Session controls and messages
  Mic as MicIcon,
  Play as StartIcon,
  SkipForward as SkipIcon,
  TriangleAlert as WarningIcon,
  ShieldCheck as PrivacyIcon,
  Check as SelectedIcon,
  // Roles on the Setup page
  CodeXml as SoftwareIcon,
  ChartColumn as DataIcon,
  PenTool as DesignIcon,
  Briefcase as BusinessIcon,
  ListChecks as ProjectIcon,
  Megaphone as MarketingIcon,
  Handshake as SalesIcon,
  Headset as SupportIcon,
  Users as PeopleIcon,
  Calculator as FinanceIcon,
  SquarePen as OwnRoleIcon,
} from 'lucide-react'

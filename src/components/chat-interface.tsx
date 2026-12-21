import { useEffect, useRef, useState, type CSSProperties } from "react";
import { initializeInterface } from "./chat-interactions";
import BiteMark, { pickHomeLogoVariant, type HomeLogoVariant } from "./bite-mark";
import { SlidingTitle, measureTitle } from "./sliding-title";
import { HugeiconsIcon } from "@hugeicons/react";
import { pickSuggestions } from "@/lib/home-suggestions";
import { DotLoader } from "./dot-loader";
import { MessageMarkdown } from "./message-markdown";
import { AddModelDialog, type DetectResult } from "./add-model-dialog";
import { EditModelDialog } from "./edit-model-dialog";
import { SettingsDialog, useSettings } from "./settings-dialog";
import { ComposerFrost, Snowfall } from "./seasonal-touches";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { settingsStore } from "@/lib/settings-store";
import { notificationState, requestNotificationPermission } from "@/lib/notifications";
import { AppTooltip } from "./app-tooltip";
import { SidebarCards } from "./sidebar-cards";
import { useChatFit } from "@/hooks/use-chat-fit";
import { initDomTooltips } from "@/lib/dom-tooltip";

import type { ChatSummary, ChatMessage } from '@/lib/chat-rules';
import type { ChatSuggestion } from '@/lib/chat-suggestions';
interface ChatProps {
  email?: string; avatarUrl?: string | null; onAvatarChange?: (file: File) => void; onAvatarRemove?: () => void; photoBusy?: boolean; photoError?: string;
  /** Respuesta en curso: `chatId` es null mientras un chat nuevo aún no existe. */
  generating?: { chatId: string | null; text: string } | null; onStop?: () => void;
  displayName?: string; workspaceName?: string; chats?: ChatSummary[]; messages?: ChatMessage[];
  activeId?: string | null; activeTitle?: string; pendingText?: string; streamingText?: string; onSelect?: (id: string) => void; onNew?: () => void;
  onSend?: (text: string) => Promise<void>; onSignOut?: () => void; pending?: boolean; error?: string;
  hasMoreChats?: boolean; hasMoreMessages?: boolean; onMoreChats?: () => void; onMoreMessages?: () => void;
  onDetectModels?: (apiKey: string) => Promise<DetectResult>;
  onListModelOptions?: (id: string) => Promise<DetectResult>;
  notice?: string;
  /** Sugerencias reales del chat abierto: el título se ve en el chip y el prompt se envía al hacer clic. */
  suggestions?: ChatSuggestion[];
}
export function ChatInterface(props: ChatProps = {}) {
  const [homeResetKey, setHomeResetKey] = useState(0);
  useEffect(() => initializeInterface(), []);
  useEffect(() => initDomTooltips(), []);
  useEffect(() => {
    const home = !props.activeId && !props.pendingText && !props.streamingText;
    document.querySelector('.app')?.classList.toggle('view-home', home);
    const crumb = document.querySelector('.crumb span:last-child');
    if (crumb) crumb.textContent = home ? 'New Conversation' : props.chats?.find(chat => chat.id === props.activeId)?.title ?? props.activeTitle ?? 'Conversación';
  }, [props.activeId, props.activeTitle, props.chats, props.pendingText, props.streamingText]);
  const handleNew = () => {
    setHomeResetKey(current => current + 1);
    props.onNew?.();
  };
  return (<div className="app view-home is-loading is-loading-main" aria-busy="true">

  
  <Titlebar workspaceName={props.workspaceName ?? "Mi workspace"} />

  
  <Sidebar {...props} onNew={handleNew} />
  <div className="scrim" id="scrim"></div>

  
  <MainPanel {...props} homeResetKey={homeResetKey} />
  <AddModelDialog detect={props.onDetectModels} />
  <EditModelDialog detect={props.onDetectModels} listOptions={props.onListModelOptions} />
  <SettingsDialog email={props.email ?? ''} displayName={props.displayName ?? 'Usuario'} avatarUrl={props.avatarUrl ?? null} photoBusy={props.photoBusy ?? false} photoError={props.photoError ?? ''} {...(props.onAvatarChange ? { onAvatarChange: props.onAvatarChange } : {})} {...(props.onAvatarRemove ? { onAvatarRemove: props.onAvatarRemove } : {})} />
</div>);
}

function Titlebar({ workspaceName }: { workspaceName: string }) { return (<header className="titlebar">
    <div className="logo-hit" aria-hidden="true"></div>
    <svg className="logo" viewBox="-60 -60 1728 1498"><path fill="currentColor" fillRule="evenodd" d="M158.0 225.0C142.7 243.7 129.7 261.7 117.0 281.0C104.3 300.3 93.2 319.2 82.0 341.0C70.8 362.8 59.2 388.5 50.0 412.0C40.8 435.5 33.8 456.3 27.0 482.0C20.2 507.7 13.0 543.3 9.0 566.0C5.0 588.7 4.5 600.7 3.0 618.0C1.5 635.3 0.5 651.3 0.0 670.0C-0.5 688.7 -0.5 710.7 0.0 730.0C0.5 749.3 1.3 767.0 3.0 786.0C4.7 805.0 6.2 822.0 10.0 844.0C13.8 866.0 19.5 893.7 26.0 918.0C32.5 942.3 40.0 966.5 49.0 990.0C58.0 1013.5 70.5 1039.8 80.0 1059.0C89.5 1078.2 94.5 1087.3 106.0 1105.0C117.5 1122.7 134.8 1147.3 149.0 1165.0C163.2 1182.7 175.0 1195.5 191.0 1211.0C207.0 1226.5 225.2 1243.0 245.0 1258.0C264.8 1273.0 288.8 1288.8 310.0 1301.0C331.2 1313.2 352.3 1322.7 372.0 1331.0C391.7 1339.3 406.8 1344.8 428.0 1351.0C449.2 1357.2 476.7 1364.0 499.0 1368.0C521.3 1372.0 542.3 1373.5 562.0 1375.0C581.7 1376.5 593.3 1377.5 617.0 1377.0C640.7 1376.5 678.2 1375.0 704.0 1372.0C729.8 1369.0 751.8 1363.7 772.0 1359.0C792.2 1354.3 806.0 1350.7 825.0 1344.0C844.0 1337.3 866.3 1328.3 886.0 1319.0C905.7 1309.7 924.3 1299.5 943.0 1288.0C961.7 1276.5 979.2 1264.8 998.0 1250.0C1016.8 1235.2 1040.7 1213.5 1056.0 1199.0C1071.3 1184.5 1077.5 1177.7 1090.0 1163.0C1102.5 1148.3 1120.0 1125.7 1131.0 1111.0C1142.0 1096.3 1150.0 1084.3 1156.0 1075.0C1162.0 1065.7 1164.2 1059.0 1167.0 1055.0C1169.8 1051.0 1173.0 1051.0 1173.0 1051.0C1173.0 1051.0 1175.7 1049.2 1179.0 1059.0C1182.3 1068.8 1186.5 1090.5 1193.0 1110.0C1199.5 1129.5 1208.3 1154.2 1218.0 1176.0C1227.7 1197.8 1239.3 1221.3 1251.0 1241.0C1262.7 1260.7 1277.2 1280.3 1288.0 1294.0C1298.8 1307.7 1307.2 1315.0 1316.0 1323.0C1324.8 1331.0 1332.0 1336.3 1341.0 1342.0C1350.0 1347.7 1362.0 1353.5 1370.0 1357.0C1378.0 1360.5 1381.8 1361.3 1389.0 1363.0C1396.2 1364.7 1405.3 1366.3 1413.0 1367.0C1420.7 1367.7 1427.5 1367.7 1435.0 1367.0C1442.5 1366.3 1450.5 1364.8 1458.0 1363.0C1465.5 1361.2 1471.5 1359.8 1480.0 1356.0C1488.5 1352.2 1499.5 1346.7 1509.0 1340.0C1518.5 1333.3 1529.7 1323.2 1537.0 1316.0C1544.3 1308.8 1547.2 1305.0 1553.0 1297.0C1558.8 1289.0 1565.7 1280.0 1572.0 1268.0C1578.3 1256.0 1585.7 1242.0 1591.0 1225.0C1596.3 1208.0 1601.3 1181.8 1604.0 1166.0C1606.7 1150.2 1606.8 1144.5 1607.0 1130.0C1607.2 1115.5 1606.2 1093.8 1605.0 1079.0C1603.8 1064.2 1602.3 1053.2 1600.0 1041.0C1597.7 1028.8 1592.8 1012.2 1591.0 1006.0C1589.2 999.8 1589.0 1004.0 1589.0 1004.0C1589.0 1004.0 1588.0 1001.8 1585.0 1006.0C1582.0 1010.2 1577.5 1019.8 1571.0 1029.0C1564.5 1038.2 1554.0 1052.0 1546.0 1061.0C1538.0 1070.0 1529.2 1077.7 1523.0 1083.0C1516.8 1088.3 1514.3 1089.8 1509.0 1093.0C1503.7 1096.2 1498.8 1099.3 1491.0 1102.0C1483.2 1104.7 1471.5 1108.0 1462.0 1109.0C1452.5 1110.0 1441.5 1109.0 1434.0 1108.0C1426.5 1107.0 1422.7 1105.2 1417.0 1103.0C1411.3 1100.8 1406.8 1099.5 1400.0 1095.0C1393.2 1090.5 1384.7 1085.0 1376.0 1076.0C1367.3 1067.0 1356.2 1053.2 1348.0 1041.0C1339.8 1028.8 1332.5 1014.3 1327.0 1003.0C1321.5 991.7 1320.8 991.0 1315.0 973.0C1309.2 955.0 1295.8 910.5 1292.0 895.0C1288.2 879.5 1285.5 900.8 1292.0 880.0C1298.5 859.2 1315.3 820.2 1331.0 770.0C1346.7 719.8 1357.5 685.3 1386.0 579.0C1414.5 472.7 1478.5 221.3 1502.0 132.0C1525.5 42.7 1522.5 60.0 1527.0 43.0C1531.5 26.0 1529.3 33.0 1529.0 30.0C1528.7 27.0 1571.3 25.8 1525.0 25.0C1478.7 24.2 1297.3 24.2 1251.0 25.0C1204.7 25.8 1263.5 -29.7 1247.0 30.0C1230.5 89.7 1169.2 321.3 1152.0 383.0C1134.8 444.7 1144.0 400.0 1144.0 400.0C1144.0 400.0 1139.3 398.0 1137.0 393.0C1134.7 388.0 1135.0 383.2 1130.0 370.0C1125.0 356.8 1118.2 337.2 1107.0 314.0C1095.8 290.8 1077.3 254.5 1063.0 231.0C1048.7 207.5 1035.8 191.0 1021.0 173.0C1006.2 155.0 985.7 134.7 974.0 123.0C962.3 111.3 961.0 110.8 951.0 103.0C941.0 95.2 929.2 85.5 914.0 76.0C898.8 66.5 879.3 55.0 860.0 46.0C840.7 37.0 819.0 28.5 798.0 22.0C777.0 15.5 756.3 10.7 734.0 7.0C711.7 3.3 691.7 0.8 664.0 0.0C636.3 -0.8 596.3 -0.3 568.0 2.0C539.7 4.3 518.3 8.5 494.0 14.0C469.7 19.5 439.2 29.5 422.0 35.0C404.8 40.5 404.2 41.2 391.0 47.0C377.8 52.8 362.0 59.2 343.0 70.0C324.0 80.8 294.0 100.3 277.0 112.0C260.0 123.7 252.3 130.5 241.0 140.0C229.7 149.5 222.8 154.8 209.0 169.0C195.2 183.2 173.3 206.3 158.0 225.0ZM690.0 108.0C701.3 108.2 702.5 108.5 711.0 110.0C719.5 111.5 731.0 114.0 741.0 117.0C751.0 120.0 760.0 123.0 771.0 128.0C782.0 133.0 792.8 137.7 807.0 147.0C821.2 156.3 841.8 171.7 856.0 184.0C870.2 196.3 880.2 207.5 892.0 221.0C903.8 234.5 914.3 246.7 927.0 265.0C939.7 283.3 956.7 311.2 968.0 331.0C979.3 350.8 985.8 364.5 995.0 384.0C1004.2 403.5 1011.5 417.7 1023.0 448.0C1034.5 478.3 1053.8 534.3 1064.0 566.0C1074.2 597.7 1080.5 623.7 1084.0 638.0C1087.5 652.3 1091.7 627.0 1085.0 652.0C1078.3 677.0 1059.2 743.7 1044.0 788.0C1028.8 832.3 1009.2 882.0 994.0 918.0C978.8 954.0 963.8 982.5 953.0 1004.0C942.2 1025.5 941.5 1027.2 929.0 1047.0C916.5 1066.8 891.0 1105.0 878.0 1123.0C865.0 1141.0 860.8 1144.3 851.0 1155.0C841.2 1165.7 831.3 1176.2 819.0 1187.0C806.7 1197.8 787.2 1212.7 777.0 1220.0C766.8 1227.3 766.8 1226.5 758.0 1231.0C749.2 1235.5 733.3 1243.2 724.0 1247.0C714.7 1250.8 712.2 1251.7 702.0 1254.0C691.8 1256.3 676.7 1259.8 663.0 1261.0C649.3 1262.2 632.5 1261.8 620.0 1261.0C607.5 1260.2 598.2 1258.3 588.0 1256.0C577.8 1253.7 568.5 1250.7 559.0 1247.0C549.5 1243.3 541.8 1240.3 531.0 1234.0C520.2 1227.7 504.8 1217.5 494.0 1209.0C483.2 1200.5 474.3 1191.5 466.0 1183.0C457.7 1174.5 451.5 1167.7 444.0 1158.0C436.5 1148.3 428.8 1137.7 421.0 1125.0C413.2 1112.3 405.5 1100.0 397.0 1082.0C388.5 1064.0 376.7 1034.8 370.0 1017.0C363.3 999.2 361.2 990.2 357.0 975.0C352.8 959.8 348.8 944.8 345.0 926.0C341.2 907.2 337.2 886.2 334.0 862.0C330.8 837.8 327.7 804.2 326.0 781.0C324.3 757.8 324.0 747.7 324.0 723.0C324.0 698.3 325.2 655.0 326.0 633.0C326.8 611.0 326.3 612.3 329.0 591.0C331.7 569.7 336.2 534.5 342.0 505.0C347.8 475.5 357.7 437.0 364.0 414.0C370.3 391.0 374.3 382.0 380.0 367.0C385.7 352.0 391.0 339.0 398.0 324.0C405.0 309.0 413.5 291.7 422.0 277.0C430.5 262.3 441.0 247.3 449.0 236.0C457.0 224.7 461.7 218.5 470.0 209.0C478.3 199.5 490.2 187.3 499.0 179.0C507.8 170.7 513.0 166.2 523.0 159.0C533.0 151.8 548.3 142.0 559.0 136.0C569.7 130.0 576.8 126.8 587.0 123.0C597.2 119.2 610.7 115.3 620.0 113.0C629.3 110.7 631.3 109.8 643.0 109.0C654.7 108.2 678.7 107.8 690.0 108.0Z"></path></svg>
    <svg className="logo-chev" width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M18 9.00005C18 9.00005 13.5811 15 12 15C10.4188 15 6 9 6 9" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path></svg>

    <div className="tb tb-toggle" id="sbToggle" role="button" tabIndex={0} aria-expanded="true" aria-label="Contraer barra lateral" data-tip="Contraer barra lateral (Ctrl+B)" style={{"left": "56px"} as CSSProperties}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" style={{"color": "var(--tb-ic)"} as CSSProperties}><path d="M2 12C2 8.31087 2 6.4663 2.81382 5.15877C3.1149 4.67502 3.48891 4.25427 3.91891 3.91554C5.08116 3 6.72077 3 10 3H14C17.2792 3 18.9188 3 20.0811 3.91554C20.5111 4.25427 20.8851 4.67502 21.1862 5.15877C22 6.4663 22 8.31087 22 12C22 15.6891 22 17.5337 21.1862 18.8412C20.8851 19.325 20.5111 19.7457 20.0811 20.0845C18.9188 21 17.2792 21 14 21H10C6.72077 21 5.08116 21 3.91891 20.0845C3.48891 19.7457 3.1149 19.325 2.81382 18.8412C2 17.5337 2 15.6891 2 12Z" stroke="currentColor" strokeWidth="1.6"></path><path d="M9.5 3L9.5 21" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.6"></path><path d="M5 7H6M5 10H6" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6"></path></svg></div>
    <div className="tb tb-nav" style={{"left": "88px"} as CSSProperties}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" style={{"color": "var(--tb-back)"} as CSSProperties}><path d="M5.5 12.002H19" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6"></path><path d="M10.9999 18.002C10.9999 18.002 4.99998 13.583 4.99997 12.0019C4.99996 10.4208 11 6.00195 11 6.00195" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6"></path></svg></div>
    <div className="tb dim tb-nav" style={{"left": "119px"} as CSSProperties}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" style={{"color": "var(--tb-dim)"} as CSSProperties}><path d="M18.5 12L4.99997 12" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6"></path><path d="M13 18C13 18 19 13.5811 19 12C19 10.4188 13 6 13 6" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6"></path></svg></div>
    <div className="tb tb-search" style={{"left": "152px"} as CSSProperties}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" style={{"color": "var(--tb-search)"} as CSSProperties}><path d="M17 17L21 21" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9"></path><path d="M19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19C15.4183 19 19 15.4183 19 11Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9"></path></svg></div>

    <div className="crumb" data-sk=""><span>{workspaceName}</span><span className="s">{"/"}</span><span>{"Error De Conexión En OpenRouter"}</span></div>

    <div className="tb tb-incog" id="incogBtn" role="button" tabIndex={0} aria-pressed="false" aria-label="Abrir modo incógnito" data-tip="Abrir modo incógnito"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11h18"></path><path d="m5 11 1.6-5.2a2 2 0 0 1 1.9-1.4h7a2 2 0 0 1 1.9 1.4L19 11"></path><circle cx="7.5" cy="17" r="2.5"></circle><circle cx="16.5" cy="17" r="2.5"></circle><path d="M10 16.5c1.3-.7 2.7-.7 4 0"></path></svg></div>
    <div className="tb" style={{"right": "46px", "color": "var(--tb-more)"} as CSSProperties}><svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M11.9967 12.5V12M11.9967 6.5V6M11.9967 18.5V18M12.9967 12.5C12.9967 11.9477 12.549 11.5 11.9967 11.5C11.4444 11.5 10.9967 11.9477 10.9967 12.5C10.9967 13.0523 11.4444 13.5 11.9967 13.5C12.549 13.5 12.9967 13.0523 12.9967 12.5ZM12.9967 6.5C12.9967 5.94772 12.549 5.5 11.9967 5.5C11.4444 5.5 10.9967 5.94772 10.9967 6.5C10.9967 7.05228 11.4444 7.5 11.9967 7.5C12.549 7.5 12.9967 7.05228 12.9967 6.5ZM12.9967 18.5C12.9967 17.9477 12.549 17.5 11.9967 17.5C11.4444 17.5 10.9967 17.9477 10.9967 18.5C10.9967 19.0523 11.4444 19.5 11.9967 19.5C12.549 19.5 12.9967 19.0523 12.9967 18.5Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path></svg></div>
    <div className="tb" style={{"right": "10px"} as CSSProperties}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" style={{"color": "var(--tb-ic)"} as CSSProperties}><path d="M2 12C2 8.3109 2 6.46633 2.81382 5.1588C3.1149 4.67505 3.48891 4.2543 3.91891 3.91557C5.08116 3.00003 6.72077 3.00003 10 3.00003H14C17.2792 3.00003 18.9188 3.00003 20.0811 3.91557C20.5111 4.2543 20.8851 4.67505 21.1862 5.1588C22 6.46633 22 8.3109 22 12C22 15.6892 22 17.5337 21.1862 18.8413C20.8851 19.325 20.5111 19.7458 20.0811 20.0845C18.9188 21 17.2792 21 14 21H10C6.72077 21 5.08116 21 3.91891 20.0845C3.48891 19.7458 3.1149 19.325 2.81382 18.8413C2 17.5337 2 15.6892 2 12Z" stroke="currentColor" strokeWidth="1.6"></path><path d="M14.5 3.00003L14.5 21" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.6"></path><path d="M18 7.00006H19M18 10.0001H19" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6"></path></svg></div>
  </header>); }

/** En móvil el sidebar es un panel superpuesto: al elegir algo se cierra (misma clase que usa chat-interactions.js). */
function closeSidebarOnMobile() {
  if (typeof window === 'undefined' || !window.matchMedia('(max-width:820px)').matches) return;
  document.querySelector('.app')?.classList.add('sb-closed');
  document.getElementById('sidebar')?.setAttribute('aria-hidden', 'true');
  document.getElementById('sbToggle')?.setAttribute('aria-expanded', 'false');
}

function Sidebar(props: ChatProps) {
  const [showAll, setShowAll] = useState(false);
  const chats = props.chats ?? [];
  const creating = !!props.generating && props.generating.chatId === null;
  const { list, fit, spread } = useChatFit(chats.length + (creating ? 1 : 0), !!props.hasMoreChats);
  // El chat abierto nunca queda escondido tras "Ver más": ocupa una de las filas que caben.
  const room = Math.max(0, fit - (creating ? 1 : 0));
  const activeHidden = chats.findIndex(chat => chat.id === props.activeId) >= room;
  const visibleChats = showAll ? chats : chats.filter((chat, index) => index < room - (activeHidden ? 1 : 0) || chat.id === props.activeId);
  const hiddenChats = chats.length > visibleChats.length;
  return (<aside className="sidebar" id="sidebar"><div className="sb-in">
    <div className="ws sk-row">
      <div className="wi">{(props.workspaceName ?? "Mi workspace").charAt(0).toUpperCase()}</div>
      <span className="wn">{props.workspaceName ?? "Mi workspace"}</span>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{"flex": "none", "color": "var(--ic-chev)"} as CSSProperties}><path d="M18 14C18 14 13.5811 19 12 19C10.4188 19 6 14 6 14" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9"></path><path d="M18 9.99996C18 9.99996 13.5811 5.00001 12 5C10.4188 4.99999 6 10 6 10" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9"></path></svg>
    </div>
    <div className="new-conv sk-row" role="button" tabIndex={0} onClick={() => { props.onNew?.(); closeSidebarOnMobile(); }} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); props.onNew?.(); closeSidebarOnMobile(); } }}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{"color": "var(--ic-new)", "margin": "0 1px 0 1px"} as CSSProperties}><path d="M12.001 4.00101V20.001" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9"></path><path d="M20.001 12.001L4.00098 12.001" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9"></path></svg>
      <span>{"New Conversation"}</span>
    </div>
    <div className="nav-item first sk-row">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" style={{"color": "var(--ic-nav-1)"} as CSSProperties}><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.8"></circle><path d="M12 8V12L14 14" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"></path></svg>
      <span>{"Automations"}</span>
    </div>
    <div className="nav-item sk-row">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" style={{"color": "var(--ic-nav-2)", "transform": "scaleY(-1)"} as CSSProperties}><path d="M3 6.5C3 5.56936 3 5.10404 3.12236 4.72746C3.36965 3.96636 3.96636 3.36965 4.72746 3.12236C5.10404 3 5.56936 3 6.5 3C7.43064 3 7.89596 3 8.27254 3.12236C9.03364 3.36965 9.63035 3.96636 9.87764 4.72746C10 5.10404 10 5.56936 10 6.5C10 7.43064 10 7.89596 9.87764 8.27254C9.63035 9.03364 9.03364 9.63035 8.27254 9.87764C7.89596 10 7.43064 10 6.5 10C5.56936 10 5.10404 10 4.72746 9.87764C3.96636 9.63035 3.36965 9.03364 3.12236 8.27254C3 7.89596 3 7.43064 3 6.5Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"></path><path d="M3 17.5C3 16.5694 3 16.104 3.12236 15.7275C3.36965 14.9664 3.96636 14.3697 4.72746 14.1224C5.10404 14 5.56936 14 6.5 14C7.43064 14 7.89596 14 8.27254 14.1224C9.03364 14.3697 9.63035 14.9664 9.87764 15.7275C10 16.104 10 16.5694 10 17.5C10 18.4306 10 18.896 9.87764 19.2725C9.63035 20.0336 9.03364 20.6303 8.27254 20.8776C7.89596 21 7.43064 21 6.5 21C5.56936 21 5.10404 21 4.72746 20.8776C3.96636 20.6303 3.36965 20.0336 3.12236 19.2725C3 18.896 3 18.4306 3 17.5Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"></path><path d="M14 17.5C14 16.5694 14 16.104 14.1224 15.7275C14.3697 14.9664 14.9664 14.3697 15.7275 14.1224C16.104 14 16.5694 14 17.5 14C18.4306 14 18.896 14 19.2725 14.1224C20.0336 14.3697 20.6303 14.9664 20.8776 15.7275C21 16.104 21 16.5694 21 17.5C21 18.4306 21 18.896 20.8776 19.2725C20.6303 20.0336 20.0336 20.6303 19.2725 20.8776C18.896 21 18.4306 21 17.5 21C16.5694 21 16.104 21 15.7275 20.8776C14.9664 20.6303 14.3697 20.0336 14.1224 19.2725C14 18.896 14 18.4306 14 17.5Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"></path><path d="M17.5 3V10M21 6.5H14" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"></path></svg>
      <span>{"Plugins"}</span>
    </div>

    <div ref={list} style={{ '--spread': `${showAll ? 0 : spread}px` } as CSSProperties} className={`sb-scroll${showAll ? ' all' : ''}`}>
    <div className="section sk-row" style={{"--skw": "56px"} as CSSProperties}>
      <span>{"Projects"}</span>
    </div>
    <p className="empty-list">Sin proyectos todavía</p>

    <div data-chats-heading className="section sk-row" style={{"--skw": "40px"} as CSSProperties}>
      <span>{"Chats"}</span>
    </div>
    {props.generating && props.generating.chatId === null && <button type="button" className="chat chats-item sk-row" onClick={() => { props.onNew?.(); closeSidebarOnMobile(); }}><span>{props.generating.text.slice(0, 60)}</span><DotLoader /></button>}
    {visibleChats.map(chat => <button key={chat.id} type="button" onPointerEnter={e => measureTitle(e.currentTarget)} onFocus={e => measureTitle(e.currentTarget)} className={`chat chats-item sk-row${props.activeId === chat.id ? ' active' : ''}`} onClick={() => { props.onSelect?.(chat.id); closeSidebarOnMobile(); }}><SlidingTitle text={chat.title} />{props.generating?.chatId === chat.id && <DotLoader />}</button>)}
    {!props.chats?.length && !props.generating && <p className="empty-list">Sin chats todavía</p>}
    {(hiddenChats || props.hasMoreChats) && <button type="button" className="sb-more" onClick={() => { if (showAll) props.onMoreChats?.(); else setShowAll(true); }}>Ver más</button>}
    {showAll && chats.length > fit && <button type="button" className="sb-more" onClick={() => setShowAll(false)}>Ver menos</button>}
    </div>

    <SidebarCards onAction={closeSidebarOnMobile} />
    <div className="account sk-row">
      <Menu.Root modal={false}>
        <Menu.Trigger asChild>
          <button type="button" className="acc-btn" aria-label="Account menu">
            <div className="avatar">{props.avatarUrl ? <img src={props.avatarUrl} alt="" /> : (props.displayName ?? "Usuario").charAt(0).toUpperCase()}</div>
            <div className="acc-txt"><span className="acc-name">{props.displayName ?? "Usuario"}</span><span className="acc-sub">{"· Personal"}</span></div>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" style={{"flex": "none", "color": "var(--ic-chev)"} as CSSProperties}><path d="M18 9.00005C18 9.00005 13.5811 15 12 15C10.4188 15 6 9 6 9" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path></svg>
          </button>
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content className="acc-menu" side="top" align="start" sideOffset={8} collisionPadding={12}>
            {props.email && <><Menu.Label className="acc-email">{props.email}</Menu.Label><Menu.Separator className="acc-sep" /></>}
            <Menu.Item className="acc-item" onSelect={() => settingsStore.openPanel()}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5h0a1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"></path></svg>
              <span>Settings</span><kbd>Ctrl ,</kbd>
            </Menu.Item>
            <Menu.Separator className="acc-sep" />
            <Menu.Item className="acc-item" onSelect={() => props.onSignOut?.()}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><path d="m16 17 5-5-5-5"></path><path d="M21 12H9"></path></svg>
              <span>Sign out</span>
            </Menu.Item>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
    </div>
  </div></aside>); }

function StreamingMessage({ text }: { text: string }) {
  // El markdown se aplica sobre el texto parcial mientras llega; react-markdown tolera bloques sin cerrar.
  return <div className="msg streaming-msg"><div className="real streaming-text"><MessageMarkdown text={text} /></div></div>;
}

const NO_SUGGESTIONS: ChatSuggestion[] = [];
function MainPanel(props: ChatProps & { homeResetKey: number }) {
  const { settings } = useSettings();
  const [permission, setPermission] = useState(notificationState);
  const notifying = settings.notifyOnComplete && permission === 'granted';
  // Con las notificaciones ya activas el aviso sobra: se cierra con su propia animación.
  useEffect(() => { if (notifying) document.getElementById('noticeX')?.click(); }, [notifying]);
  async function enableNotifications() {
    const result = await requestNotificationPermission();
    setPermission(result);
    if (result === 'granted') settingsStore.update({ notifyOnComplete: true });
  }
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const sending = useRef(false);
  const suggestions = props.suggestions ?? NO_SUGGESTIONS;
  // Tres sugerencias al azar al entrar, y otras nuevas cada vez que se vuelve al inicio.
  const atHome = !props.activeId && !props.pendingText && !props.streamingText;
  const wasHome = useRef(atHome);
  const rolledLogo = useRef(false);
  const [logoVariant, setLogoVariant] = useState<HomeLogoVariant>('metal');
  const [starters, setStarters] = useState(() => pickSuggestions());
  useEffect(() => {
    if (atHome && !wasHome.current) setStarters(pickSuggestions());
    if (atHome && (!rolledLogo.current || !wasHome.current)) {
      rolledLogo.current = true;
      setLogoVariant(pickHomeLogoVariant());
    }
    wasHome.current = atHome;
  }, [atHome]);
  useEffect(() => {
    if (!props.homeResetKey) return;
    setLogoVariant(pickHomeLogoVariant());
  }, [props.homeResetKey]);
  // El difuminado del borde de los chips se calcula con su ancho: se recalcula cuando cambian las sugerencias.
  useEffect(() => { const id = requestAnimationFrame(() => window.dispatchEvent(new Event('resize'))); return () => cancelAnimationFrame(id); }, [suggestions]);
  async function send(override?: string) {
    const text = (override ?? draft).trim();
    if (!text || props.pending || sending.current || !props.onSend) return;
    // El mensaje sale del cuadro al instante; si falla, se devuelve para poder reintentar sin reescribir.
    // Una sugerencia se envía tal cual y no toca lo que el usuario esté escribiendo.
    const fromDraft = override === undefined;
    sending.current = true; if (fromDraft) setDraft('');
    try { await props.onSend(text); }
    catch { if (fromDraft) setDraft(current => current || text); /* The owner renders the mutation error. */ }
    finally { sending.current = false; }
  }
  // Sigue lo último de la conversación solo si ya estabas al final: subir a leer no te arrastra abajo.
  const follow = useRef(true);
  const [awayFromEnd, setAwayFromEnd] = useState(false);
  function trackScroll() {
    const box = scrollRef.current;
    if (!box) return;
    const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    follow.current = atEnd;
    setAwayFromEnd(!atEnd);
  }
  // Al cambiar de chat o enviar un mensaje se vuelve a seguir el final.
  useEffect(() => { follow.current = true; }, [props.activeId]);
  useEffect(() => { if (props.pendingText) follow.current = true; }, [props.pendingText]);
  useEffect(() => {
    const box = scrollRef.current;
    if (box && follow.current) box.scrollTop = box.scrollHeight;
    trackScroll();
  }, [props.messages?.length, props.pendingText, props.streamingText, props.pending, props.activeId, props.notice]);
  function scrollToEnd() {
    const box = scrollRef.current;
    if (!box) return;
    follow.current = true;
    // Mientras llega una respuesta se salta directo: una animación se quedaría corta.
    box.scrollTo({ top: box.scrollHeight, behavior: props.pending ? 'auto' : 'smooth' });
  }
  return (<main className="main">
    <div className={`home${logoVariant === 'iridescence' ? ' logo-iridescence' : ''}`}>
      <div className="logo-wrap">
        <canvas id="homeLogoGL" width="360" height="312" aria-hidden="true"></canvas>
        <svg className="home-logo" id="homeLogo" viewBox="-60 -60 1728 1498"><defs><linearGradient id="hlg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{"stopColor": "var(--hl-a)"} as CSSProperties}></stop><stop offset="1" style={{"stopColor": "var(--hl-b)"} as CSSProperties}></stop></linearGradient></defs></svg>
        {atHome && logoVariant === 'iridescence' && <BiteMark onUnsupported={() => setLogoVariant('metal')} />}
      </div>
      <h1 className="home-title" id="homeTitle"></h1>
    </div>
    <div className="scroll" id="scroll" ref={scrollRef} onScroll={trackScroll}><div className="col">
      {(props.messages ?? []).map(message => <div key={message.id} className={message.role === 'user' ? 'bubble' : 'msg'}><div className="real">{message.role === 'user' ? <div className="plain-text">{message.content}</div> : <MessageMarkdown text={message.content} />}</div></div>)}
      {props.pendingText && <div className="bubble"><div className="real"><div className="plain-text">{props.pendingText}</div></div></div>}
      {props.notice && <div role="status" className="msg fallback-notice"><div className="real">{props.notice}</div></div>}
      {props.streamingText && <StreamingMessage text={props.streamingText} />}
      {props.pending && !props.streamingText && <div role="status" className="msg"><div className="real">Pensando…</div></div>}
      {props.hasMoreMessages && <button className="auth-text-button" onClick={props.onMoreMessages}>Más mensajes</button>}
    </div></div>
    <button className={`to-end${awayFromEnd ? ' show' : ''}${suggestions.length ? ' has-chips' : ''}${props.error ? ' has-error' : ''}`} aria-hidden={!awayFromEnd} tabIndex={awayFromEnd ? 0 : -1} type="button" aria-label="Ir al final del chat" onClick={scrollToEnd}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 5v14" /><path d="m6 13 6 6 6-6" /></svg></button>

    <div className="cw">
      <div className="chips" id="chips">{suggestions.map(item => <AppTooltip key={item.title} content={item.prompt}><button className="chip" type="button" disabled={props.pending} onClick={() => void send(item.prompt)}>{item.title}</button></AppTooltip>)}</div>
      <div className="sugs" id="sugs">
        {starters.map(item => <AppTooltip key={item.title} content={item.prompt} side="right" delay={500}><button className="sug" type="button" disabled={props.pending} onClick={() => void send(item.prompt)}><HugeiconsIcon icon={item.icon} size={16} strokeWidth={1.8} color={item.color} aria-hidden="true" /><span>{item.title}</span></button></AppTooltip>)}
      </div>
      <div className="wspick" id="wspick">
        <div className="wi" aria-hidden="true">{(props.workspaceName ?? 'Mi workspace').charAt(0).toUpperCase()}</div>
        <span id="wspickName">{props.workspaceName ?? 'Mi workspace'}</span>
      </div>
      {props.onStop
        ? <AppTooltip content="Detener generación" delay={500}><button className="a stop-gen" type="button" aria-label="Detener generación" onClick={props.onStop}><i /></button></AppTooltip>
        : <AppTooltip content="Enviar mensaje" delay={500}><button className={`a send demo-send${draft.trim() && !props.pending ? ' ready' : ''}`} type="button" aria-label="Enviar mensaje" disabled={!draft.trim() || props.pending} onClick={() => void send()}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"></path><path d="m13 6 6 6-6 6"></path></svg></button></AppTooltip>}
      <div className="notice" id="notice">
        <svg className="nic nic-b" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10.268 21a2 2 0 0 0 3.464 0"></path><path d="M15 8h6"></path><path d="M18 5v6"></path><path d="M20.002 14.464a9 9 0 0 0 .738.863A1 1 0 0 1 20 17H4a1 1 0 0 1-.74-1.673C4.59 13.956 6 12.499 6 8a6 6 0 0 1 8.75-5.332"></path></svg>
        <span className="nt"><span className="nt-l">{"Recibe una notificación cuando Abstract termine"}</span><span className="nt-s">{"Avisarme al terminar"}</span></span>
        <svg className="nic nic-i" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>
        <span className="nspace"></span>
        <button className="act" type="button" disabled={permission === 'denied' || permission === 'unsupported'} title={permission === 'denied' ? 'Permite las notificaciones en los ajustes del sitio del navegador' : permission === 'unsupported' ? 'En iPhone o iPad, agrega Abstract a la pantalla de inicio' : undefined} onClick={() => void enableNotifications()}>{permission === 'denied' ? 'Bloqueadas' : permission === 'unsupported' ? 'No disponible' : 'Activar'}</button>
        <AppTooltip content="Cerrar"><button className="x" id="noticeX" type="button" aria-label="Cerrar"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg></button></AppTooltip>
      </div>
      <div className="ring">{settings.seasonalTouches && <Snowfall />}</div>
      <div className="composer">{settings.seasonalTouches && <ComposerFrost />}</div>
      <div className="sk-only sk-comp" aria-hidden="true">
        <i className="sk" style={{"left": "18px", "top": "29px", "width": "260px", "height": "11px"} as CSSProperties}></i>
        <i className="sk" style={{"left": "19px", "top": "63px", "width": "14px", "height": "14px", "borderRadius": "5px"} as CSSProperties}></i>
        <i className="sk" style={{"left": "47px", "top": "65px", "width": "112px", "height": "10px"} as CSSProperties}></i>
        <i className="sk" style={{"right": "122px", "top": "65px", "width": "44px", "height": "10px"} as CSSProperties}></i>
        <i className="sk" style={{"right": "91px", "top": "62px", "width": "15px", "height": "15px"} as CSSProperties}></i>
        <i className="sk" style={{"right": "52px", "top": "56px", "width": "28px", "height": "28px", "borderRadius": "50%"} as CSSProperties}></i>
        <i className="sk" style={{"right": "12px", "top": "56px", "width": "28px", "height": "28px", "borderRadius": "50%"} as CSSProperties}></i>
      </div>

      <textarea className="a ph message-input" aria-label="Mensaje" placeholder="Escribe un mensaje…" value={draft} maxLength={4000} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key !== 'Enter' || e.nativeEvent.isComposing) return; const submit = settings.enterToSend ? !e.shiftKey : (e.ctrlKey || e.metaKey); if (submit) { e.preventDefault(); void send(); } }} />
      {props.error && <div className="chat-error" role="alert">{props.error}</div>}
      <div className="a hit" style={{"left": "12px", "top": "56px", "color": "var(--comp-plus)"} as CSSProperties}><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M12.001 4.00101V20.001" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9"></path><path d="M20.001 12.001L4.00098 12.001" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9"></path></svg></div>

      <div className="mmw" id="mmw">
        <div className="ms" id="ms">
          <div className="ms-l"><span>{"Faster"}</span><span>{"Smarter"}</span></div>
          <div className="ms-t" id="msT" role="slider" tabIndex={0} aria-label="Velocidad frente a inteligencia" aria-valuemin={0} aria-valuemax={3} aria-valuenow={2}>
            <div className="ms-f"><canvas id="msGL"></canvas></div><i className="ms-d" style={{"--i": "0"} as CSSProperties}></i><i className="ms-d" style={{"--i": "1"} as CSSProperties}></i><i className="ms-d" style={{"--i": "2"} as CSSProperties}></i><i className="ms-d" style={{"--i": "3"} as CSSProperties}></i><div className="ms-k"></div>
          </div>
        </div>
        <div className="mm" id="mm" role="menu" aria-label="Modelo"></div>
      </div>
      <div className="a model" role="button" tabIndex={0} aria-haspopup="menu" aria-expanded="false" aria-label="Seleccionar modelo">
        <svg className="model-plus" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13.3382 10H10.6618C9.1273 10 8.36006 10 8.08543 9.49297C7.8108 8.98594 8.21743 8.32019 9.0307 6.9887L10.3689 4.79773C11.101 3.59924 11.467 3 12 3C12.533 3 12.899 3.59924 13.6311 4.79773L14.9693 6.9887C15.7826 8.32019 16.1892 8.98594 15.9146 9.49297C15.6399 10 14.8727 10 13.3382 10Z"></path><circle cx="17.5" cy="17.5" r="3.5"></circle><path d="M9.66294 20.1111C10 19.6067 10 18.9045 10 17.5C10 16.0955 10 15.3933 9.66294 14.8889C9.51702 14.6705 9.32952 14.483 9.11114 14.3371C8.60669 14 7.90446 14 6.5 14C5.09554 14 4.39331 14 3.88886 14.3371C3.67048 14.483 3.48298 14.6705 3.33706 14.8889C3 15.3933 3 16.0955 3 17.5C3 18.9045 3 19.6067 3.33706 20.1111C3.48298 20.3295 3.67048 20.517 3.88886 20.6629C4.39331 21 5.09554 21 6.5 21C7.90446 21 8.60669 21 9.11114 20.6629C9.32952 20.517 9.51702 20.3295 9.66294 20.1111Z"></path></svg>
        <i className="model-provider-logo" aria-hidden="true" /><span>{"Add provider"}</span><span className="lvl">{""}</span>
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" style={{"marginLeft": "5px", "color": "var(--model-chev)"} as CSSProperties}><path d="M18 9.00005C18 9.00005 13.5811 15 12 15C10.4188 15 6 9 6 9" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path></svg>
      </div>

      <div className="a auto">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M18.7088 3.49534C16.8165 2.55382 14.5009 2 12 2C9.4991 2 7.1835 2.55382 5.29116 3.49534C4.36318 3.95706 3.89919 4.18792 3.4496 4.91378C3 5.63965 3 6.34248 3 7.74814V11.2371C3 16.9205 7.54236 20.0804 10.173 21.4338C10.9067 21.8113 11.2735 22 12 22C12.7265 22 13.0933 21.8113 13.8269 21.4338C16.4576 20.0804 21 16.9205 21 11.2371L21 7.74814C21 6.34249 21 5.63966 20.5504 4.91378C20.1008 4.18791 19.6368 3.95706 18.7088 3.49534Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7"></path></svg>
        <span>{"Auto"}</span>
      </div>
      <div className="a hit mic" style={{"right": "84.5px", "top": "55.5px", "color": "var(--comp-mic)"} as CSSProperties}><svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M7 6.5C7 4.01472 9.01472 2 11.5 2C13.9853 2 16 4.01472 16 6.5V11.5C16 13.9853 13.9853 16 11.5 16C9.01472 16 7 13.9853 7 11.5V6.5Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7"></path><path d="M11.5 19H11.0828C7.57267 19 4.57706 16.4623 4 13M11.5 19H11.9172C15.4273 19 18.4229 16.4623 19 13M11.5 19V22" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7"></path></svg></div>

      <div className="a voice">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M9 3V21" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.1"></path><path d="M6 7V17" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.1"></path><path d="M12 6V18" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.1"></path><path d="M15 9L15 15" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.1"></path><path d="M18 7L18 17" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.1"></path><path d="M21 11L21 13" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.1"></path><path d="M3 11L3 13" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.1"></path></svg>
      </div>
      <div className="a stop"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{"color": "var(--stop-red)", "fill": "var(--stop-red)"} as CSSProperties}><path d="M4 12C4 8.72077 4 7.08116 4.81382 5.91891C5.1149 5.48891 5.48891 5.1149 5.91891 4.81382C7.08116 4 8.72077 4 12 4C15.2792 4 16.9188 4 18.0811 4.81382C18.5111 5.1149 18.8851 5.48891 19.1862 5.91891C20 7.08116 20 8.72077 20 12C20 15.2792 20 16.9188 19.1862 18.0811C18.8851 18.5111 18.5111 18.8851 18.0811 19.1862C16.9188 20 15.2792 20 12 20C8.72077 20 7.08116 20 5.91891 19.1862C5.48891 18.8851 5.1149 18.5111 4.81382 18.0811C4 16.9188 4 15.2792 4 12Z" stroke="currentColor" strokeWidth="1.5"></path></svg></div>
    </div>
  </main>); }

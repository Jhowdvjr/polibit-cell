// Página principal: catálogo de aparelhos, preços e formulário de orçamento. O robô lê o APARELHOS daqui.
// ===== Dados da loja: altere aqui =====
const TAXA_PRIORIDADE=70; // em reais
// Datas em que a loja não abre (sábado e domingo já ficam de fora). Uma por linha:
// 'MM-DD' vale todo ano; 'AAAA-MM-DD' vale só naquele dia. O mês vem antes do dia.
const DATAS_FECHADAS=[
 '01-01',
 '12-25',
 '2026-12-31',
];
const LOJA={whatsapp:'5511967892909',abre:8,fecha:18,diasNaAgenda:8};
// Catálogo: para incluir ou tirar um modelo, edite a lista. Separe por vírgula.
const APARELHOS={
Samsung:{
 'Galaxy A':'A01,A01 Core,A02,A02s,A03,A03s,A03 Core,A04,A04e,A04s,A05,A05s,A06,A06 5G,A07,A10,A10s,A11,A12,A13,A13 5G,A14,A14 5G,A15,A15 5G,A16,A16 5G,A17,A17 5G,A20,A20s,A21s,A22,A22 5G,A23,A23 5G,A24,A25 5G,A26 5G,A30,A30s,A31,A32,A32 5G,A33 5G,A34 5G,A35 5G,A36 5G,A37 5G,A50,A51,A52,A52 5G,A52s 5G,A53 5G,A54 5G,A55 5G,A56 5G,A57 5G,A70,A71,A72,A73 5G,A80',
 'Galaxy S':'S8,S8+,S9,S9+,S10e,S10,S10+,S10 Lite,S20,S20+,S20 Ultra,S20 FE,S20 FE 5G,S21,S21+,S21 Ultra,S21 FE,S22,S22+,S22 Ultra,S23,S23+,S23 Ultra,S23 FE,S24,S24+,S24 Ultra,S24 FE,S25,S25+,S25 Ultra,S25 Edge,S25 FE,S26,S26+,S26 Ultra',
 'Galaxy M':'M10,M12,M13,M14 5G,M15 5G,M20,M21s,M22,M23 5G,M30,M31,M32,M33 5G,M34 5G,M35 5G,M51,M52 5G,M53 5G,M54 5G,M55 5G,M62',
 'Galaxy Note':'Note 8,Note 9,Note 10,Note 10+,Note 10 Lite,Note 20,Note 20 Ultra',
 'Galaxy J':'J2 Core,J4,J4+,J4 Core,J5,J5 Prime,J5 Pro,J6,J6+,J7,J7 Prime,J7 Pro,J8',
 'Galaxy Z':'Z Flip,Z Flip3,Z Flip4,Z Flip5,Z Flip6,Z Flip7,Z Fold2,Z Fold3,Z Fold4,Z Fold5,Z Fold6,Z Fold7'},
Apple:{
 'iPhone 6 a SE':'iPhone 6,iPhone 6 Plus,iPhone 6s,iPhone 6s Plus,iPhone 7,iPhone 7 Plus,iPhone 8,iPhone 8 Plus,iPhone SE (1ª geração),iPhone SE (2ª geração),iPhone SE (3ª geração)',
 'iPhone X e 11':'iPhone X,iPhone XR,iPhone XS,iPhone XS Max,iPhone 11,iPhone 11 Pro,iPhone 11 Pro Max',
 'iPhone 12 e 13':'iPhone 12 mini,iPhone 12,iPhone 12 Pro,iPhone 12 Pro Max,iPhone 13 mini,iPhone 13,iPhone 13 Pro,iPhone 13 Pro Max',
 'iPhone 14 e 15':'iPhone 14,iPhone 14 Plus,iPhone 14 Pro,iPhone 14 Pro Max,iPhone 15,iPhone 15 Plus,iPhone 15 Pro,iPhone 15 Pro Max',
 'iPhone 16 a 18':'iPhone 16e,iPhone 16,iPhone 16 Plus,iPhone 16 Pro,iPhone 16 Pro Max,iPhone 17e,iPhone 17,iPhone Air,iPhone 17 Pro,iPhone 17 Pro Max,iPhone 18 Pro,iPhone 18 Pro Max,iPhone Duo'},
Motorola:{
 'Moto G':'Moto G6,Moto G6 Play,Moto G6 Plus,Moto G7,Moto G7 Play,Moto G7 Power,Moto G7 Plus,Moto G8,Moto G8 Play,Moto G8 Plus,Moto G8 Power,Moto G8 Power Lite,Moto G9 Play,Moto G9 Power,Moto G9 Plus,Moto G04,Moto G04s,Moto G05,Moto G06,Moto G10,Moto G13,Moto G14,Moto G15,Moto G17,Moto G20,Moto G22,Moto G23,Moto G24,Moto G24 Power,Moto G30,Moto G31,Moto G32,Moto G34 5G,Moto G35 5G,Moto G41,Moto G42,Moto G47 5G,Moto G50 5G,Moto G51 5G,Moto G52,Moto G53 5G,Moto G54 5G,Moto G55 5G,Moto G56 5G,Moto G60,Moto G60s,Moto G62 5G,Moto G67 5G,Moto G71 5G,Moto G73 5G,Moto G75 5G,Moto G77 5G,Moto G82 5G,Moto G84 5G,Moto G85 5G,Moto G86 5G,Moto G100,Moto G200 5G,Moto G Max 5G',
 'Moto E':'Moto E5,Moto E5 Play,Moto E5 Plus,Moto E6 Play,Moto E6 Plus,Moto E6s,Moto E7,Moto E7 Plus,Moto E7 Power,Moto E13,Moto E14,Moto E15,Moto E20,Moto E22,Moto E32,Moto E40',
 'Moto One':'One,One Action,One Fusion,One Fusion+,One Hyper,One Macro,One Vision,One Zoom',
 'Edge':'Edge,Edge+,Edge 20,Edge 20 Lite,Edge 20 Pro,Edge 30,Edge 30 Fusion,Edge 30 Neo,Edge 30 Pro,Edge 30 Ultra,Edge 40,Edge 40 Neo,Edge 50,Edge 50 Fusion,Edge 50 Neo,Edge 50 Pro,Edge 50 Ultra,Edge 60,Edge 60 Fusion,Edge 60 Neo,Edge 60 Pro,Edge 70,Edge 70 Fusion,Edge 70 Pro',
 'Razr e Signature':'Razr 40,Razr 40 Ultra,Razr 50,Razr 50 Ultra,Razr 60,Razr 60 Ultra,Razr 70,Razr 70 Ultra,Razr Fold,Signature'},
Xiaomi:{
 'Redmi':'Redmi 9,Redmi 9A,Redmi 9C,Redmi 10,Redmi 10A,Redmi 10C,Redmi 12,Redmi 12C,Redmi 13,Redmi 13C,Redmi 14C,Redmi 15,Redmi 15C,Redmi A1,Redmi A2,Redmi A3,Redmi A5',
 'Redmi Note':'Redmi Note 8,Redmi Note 8 Pro,Redmi Note 9,Redmi Note 9S,Redmi Note 9 Pro,Redmi Note 10,Redmi Note 10S,Redmi Note 10 Pro,Redmi Note 11,Redmi Note 11S,Redmi Note 11 Pro,Redmi Note 12,Redmi Note 12S,Redmi Note 12 Pro,Redmi Note 13,Redmi Note 13 Pro,Redmi Note 13 Pro+,Redmi Note 14,Redmi Note 14 Pro,Redmi Note 14 Pro+,Redmi Note 15,Redmi Note 15 Pro,Redmi Note 15 Pro+',
 'Poco':'Poco X3 NFC,Poco X3 Pro,Poco X4 Pro,Poco X5,Poco X5 Pro,Poco X6,Poco X6 Pro,Poco X7,Poco X7 Pro,Poco X8 Pro,Poco F3,Poco F4,Poco F5,Poco F6,Poco F7,Poco F8 Pro,Poco M3,Poco M4 Pro,Poco M5,Poco M5s,Poco M6 Pro,Poco M8,Poco C65,Poco C75,Poco C85',
 'Xiaomi e Mi':'Mi 9,Mi 9T,Mi 10T,Mi 11 Lite,Mi 11,Xiaomi 11T,Xiaomi 11T Pro,Xiaomi 12,Xiaomi 12 Lite,Xiaomi 12T,Xiaomi 13,Xiaomi 13 Lite,Xiaomi 13T,Xiaomi 14,Xiaomi 14T,Xiaomi 14T Pro,Xiaomi 15,Xiaomi 15T,Xiaomi 15T Pro'}
};
// Troca de tela: valor final ao cliente, em reais. O robô atualiza o precos.json todo dia;
// a cópia abaixo serve de reserva. Preço com mais de 5 dias vira "Consulte o valor".
let PRECOS={"atualizado":"2026-12-28T08:20:21.696Z","precos":{"Samsung":{"Galaxy A01":{"top":304,"conector":120},"Galaxy A01 Core":{"top":264,"conector":120},"Galaxy A02":{"boa":242,"top":286,"conector":120},"Galaxy A02s":{"top":304,"conector":120},"Galaxy A03":{"top":315,"conector":120},"Galaxy A03s":{"boa":269,"top":308,"conector":120},"Galaxy A03 Core":{"top":316,"conector":120},"Galaxy A04":{"conector":120},"Galaxy A04e":{"boa":291,"top":306,"conector":120},"Galaxy A04s":{"boa":269,"top":299,"conector":120},"Galaxy A05":{"top":318,"conector":120},"Galaxy A05s":{"top":335,"conector":120},"Galaxy A06":{"top":321,"conector":120},"Galaxy A06 5G":{"conector":120},"Galaxy A07":{"top":279,"conector":120},"Galaxy A10":{"top":264,"conector":120},"Galaxy A10s":{"top":307,"conector":120},"Galaxy A11":{"top":312,"conector":120},"Galaxy A12":{"top":300,"conector":120},"Galaxy A13":{"top":308,"conector":120},"Galaxy A13 5G":{"boa":269,"top":299,"conector":120},"Galaxy A14":{"top":312,"conector":120},"Galaxy A14 5G":{"top":319,"conector":120},"Galaxy A15":{"boa":333,"conector":120},"Galaxy A15 5G":{"boa":333,"conector":120},"Galaxy A16":{"boa":345,"top":569,"conector":120},"Galaxy A16 5G":{"boa":347,"top":584,"conector":120},"Galaxy A17":{"boa":362,"conector":120},"Galaxy A17 5G":{"conector":120},"Galaxy A20":{"boa":314,"top":409,"conector":120},"Galaxy A20s":{"top":315,"conector":120},"Galaxy A21s":{"top":264,"conector":120},"Galaxy A22":{"boa":308,"top":502,"conector":120},"Galaxy A22 5G":{"conector":120},"Galaxy A23":{"top":310,"conector":120},"Galaxy A23 5G":{"top":316,"conector":120},"Galaxy A24":{"boa":339,"conector":120},"Galaxy A25 5G":{"boa":329,"top":606,"conector":120},"Galaxy A26 5G":{"boa":392,"conector":120},"Galaxy A30":{"boa":311,"conector":120},"Galaxy A30s":{"boa":304,"top":454,"conector":120},"Galaxy A31":{"boa":331,"top":522,"conector":120},"Galaxy A32":{"boa":320,"top":522,"conector":120},"Galaxy A32 5G":{"boa":268,"top":316,"conector":120},"Galaxy A33 5G":{"boa":349,"conector":120},"Galaxy A34 5G":{"boa":365,"top":640,"conector":120},"Galaxy A35 5G":{"boa":389,"conector":120},"Galaxy A36 5G":{"boa":395,"conector":120},"Galaxy A37 5G":{"conector":120},"Galaxy A50":{"boa":311,"conector":120},"Galaxy A51":{"boa":291,"top":522,"conector":120},"Galaxy A52":{"boa":352,"top":575,"conector":120},"Galaxy A52 5G":{"boa":352,"top":575,"conector":120},"Galaxy A52s 5G":{"boa":352,"top":575,"conector":120},"Galaxy A53 5G":{"boa":403,"conector":132},"Galaxy A54 5G":{"boa":398,"top":584,"conector":122},"Galaxy A55 5G":{"boa":417,"top":594,"conector":120},"Galaxy A56 5G":{"boa":416,"conector":120},"Galaxy A57 5G":{"conector":120},"Galaxy A70":{"boa":312,"conector":120},"Galaxy A71":{"boa":352,"top":529,"conector":132},"Galaxy A72":{"boa":349,"top":559,"conector":120},"Galaxy A73 5G":{"boa":387,"conector":120},"Galaxy A80":{"conector":120},"Galaxy S8":{"boa":432,"conector":120},"Galaxy S8+":{"conector":120},"Galaxy S9":{"conector":120},"Galaxy S9+":{"conector":120},"Galaxy S10e":{"conector":120},"Galaxy S10":{"boa":579,"conector":120},"Galaxy S10+":{"boa":509,"conector":120},"Galaxy S10 Lite":{"conector":120},"Galaxy S20":{"boa":497,"top":977,"conector":120},"Galaxy S20+":{"boa":593,"top":906,"conector":120},"Galaxy S20 Ultra":{"boa":602,"conector":120},"Galaxy S20 FE":{"boa":372,"top":566,"conector":149},"Galaxy S20 FE 5G":{"boa":372,"top":566,"conector":120},"Galaxy S21":{"boa":511,"top":992,"conector":120},"Galaxy S21+":{"boa":609,"conector":120},"Galaxy S21 Ultra":{"boa":602,"top":828,"conector":120},"Galaxy S21 FE":{"boa":411,"top":626,"conector":190},"Galaxy S22":{"boa":660,"conector":120},"Galaxy S22+":{"boa":525,"conector":120},"Galaxy S22 Ultra":{"boa":696,"top":1703,"conector":120},"Galaxy S23":{"boa":660,"top":1463,"conector":120},"Galaxy S23+":{"boa":590,"conector":120},"Galaxy S23 Ultra":{"boa":590,"top":1557,"conector":120},"Galaxy S23 FE":{"boa":458,"top":623,"conector":120},"Galaxy S24":{"boa":758,"conector":120},"Galaxy S24+":{"top":1160,"conector":120},"Galaxy S24 Ultra":{"conector":120},"Galaxy S24 FE":{"conector":182},"Galaxy S25":{"boa":769,"conector":120},"Galaxy S25+":{"conector":120},"Galaxy S25 Ultra":{"conector":120},"Galaxy S25 Edge":{"conector":120},"Galaxy S25 FE":{"boa":506,"conector":120},"Galaxy S26":{"conector":120},"Galaxy S26+":{"conector":120},"Galaxy S26 Ultra":{"conector":120},"Galaxy M10":{"top":264,"conector":120},"Galaxy M12":{"top":300,"conector":120},"Galaxy M13":{"top":308,"conector":120},"Galaxy M14 5G":{"conector":120},"Galaxy M15 5G":{"boa":333,"conector":120},"Galaxy M20":{"conector":120},"Galaxy M21s":{"boa":284,"top":454,"conector":120},"Galaxy M22":{"boa":330,"conector":120},"Galaxy M23 5G":{"top":272,"conector":120},"Galaxy M30":{"boa":284,"top":469,"conector":120},"Galaxy M31":{"boa":284,"top":469,"conector":120},"Galaxy M32":{"boa":347,"conector":120},"Galaxy M33 5G":{"top":272,"conector":120},"Galaxy M34 5G":{"boa":329,"conector":120},"Galaxy M35 5G":{"boa":339,"top":553,"conector":120},"Galaxy M51":{"boa":354,"top":527,"conector":120},"Galaxy M52 5G":{"boa":342,"top":521,"conector":149},"Galaxy M53 5G":{"boa":365,"top":561,"conector":120},"Galaxy M54 5G":{"conector":120},"Galaxy M55 5G":{"boa":350,"conector":120},"Galaxy M62":{"boa":310,"top":538,"conector":120},"Galaxy Note 8":{"conector":120},"Galaxy Note 9":{"conector":120},"Galaxy Note 10":{"boa":497,"conector":120},"Galaxy Note 10+":{"boa":728,"conector":120},"Galaxy Note 10 Lite":{"conector":120},"Galaxy Note 20":{"boa":660,"conector":120},"Galaxy Note 20 Ultra":{"boa":696,"conector":120},"Galaxy J2 Core":{"top":258,"conector":120},"Galaxy J4":{"boa":247,"conector":120},"Galaxy J4+":{"top":272,"conector":120},"Galaxy J4 Core":{"top":272,"conector":120},"Galaxy J5":{"boa":230,"top":349,"conector":120},"Galaxy J5 Prime":{"top":253,"conector":120},"Galaxy J5 Pro":{"conector":120},"Galaxy J6":{"boa":267,"conector":120},"Galaxy J6+":{"top":272,"conector":120},"Galaxy J7":{"boa":253,"top":319,"conector":120},"Galaxy J7 Prime":{"top":258,"conector":120},"Galaxy J7 Pro":{"conector":120},"Galaxy J8":{"boa":267,"top":456,"conector":120},"Galaxy Z Flip":{"conector":120},"Galaxy Z Flip3":{"conector":120},"Galaxy Z Flip4":{"conector":120},"Galaxy Z Flip5":{"top":2134,"conector":120},"Galaxy Z Flip6":{"conector":120},"Galaxy Z Flip7":{"conector":120},"Galaxy Z Fold2":{"conector":120},"Galaxy Z Fold3":{"conector":120},"Galaxy Z Fold4":{"conector":120},"Galaxy Z Fold5":{"conector":120},"Galaxy Z Fold6":{"conector":120},"Galaxy Z Fold7":{"conector":120}},"Apple":{"iPhone 6":{"boa":217},"iPhone 6s":{"boa":242,"conector":120},"iPhone 7":{"conector":120},"iPhone 7 Plus":{"conector":120},"iPhone 8 Plus":{"conector":120},"iPhone SE (2ª geração)":{"conector":124},"iPhone X":{"boa":327,"top":408},"iPhone XR":{"boa":288,"conector":120},"iPhone XS":{"boa":287},"iPhone XS Max":{"boa":320},"iPhone 11":{"boa":291,"top":350,"conector":131},"iPhone 11 Pro":{"boa":342,"top":511},"iPhone 11 Pro Max":{"boa":356,"top":607},"iPhone 12 mini":{"boa":396},"iPhone 12":{"boa":358,"top":649,"conector":135},"iPhone 12 Pro":{"boa":358,"top":649},"iPhone 12 Pro Max":{"boa":396,"top":743,"conector":135},"iPhone 13 mini":{"boa":397},"iPhone 13":{"boa":367,"top":681,"conector":186},"iPhone 13 Pro":{"boa":382,"top":696,"conector":192},"iPhone 13 Pro Max":{"boa":390,"top":715,"conector":188},"iPhone 14":{"boa":372,"top":664},"iPhone 14 Plus":{"boa":354},"iPhone 14 Pro":{"boa":412,"top":608},"iPhone 14 Pro Max":{"boa":416,"top":651},"iPhone 15":{"boa":382,"top":690},"iPhone 15 Plus":{"boa":604},"iPhone 15 Pro":{"boa":403,"top":698},"iPhone 15 Pro Max":{"boa":452,"top":681},"iPhone 16":{"boa":469},"iPhone 16 Pro":{"boa":486},"iPhone 16 Pro Max":{"boa":454,"top":1441,"conector":234},"iPhone 17":{"conector":308},"iPhone 17 Pro Max":{"boa":537}},"Motorola":{"Moto G6":{"conector":120},"Moto G6 Play":{"top":257,"conector":120},"Moto G6 Plus":{"conector":120},"Moto G7":{"top":294,"conector":120},"Moto G7 Play":{"top":321,"conector":120},"Moto G7 Power":{"top":334,"conector":120},"Moto G7 Plus":{"top":294,"conector":120},"Moto G8":{"top":310,"conector":122},"Moto G8 Play":{"top":370,"conector":120},"Moto G8 Plus":{"top":374,"conector":120},"Moto G8 Power":{"top":302,"conector":120},"Moto G8 Power Lite":{"top":316,"conector":120},"Moto G9 Play":{"top":268,"conector":120},"Moto G9 Power":{"conector":120},"Moto G9 Plus":{"boa":290,"top":346,"conector":120},"Moto G04":{"top":315,"conector":120},"Moto G04s":{"top":315,"conector":120},"Moto G05":{"top":319,"conector":120},"Moto G06":{"boa":271,"top":330,"conector":120},"Moto G10":{"top":316,"conector":120},"Moto G13":{"top":311,"conector":120},"Moto G14":{"boa":261,"top":311,"conector":120},"Moto G15":{"top":319,"conector":120},"Moto G17":{"conector":120},"Moto G20":{"top":316,"conector":120},"Moto G22":{"top":318,"conector":120},"Moto G23":{"top":311,"conector":120},"Moto G24":{"top":337,"conector":120},"Moto G24 Power":{"top":274,"conector":120},"Moto G30":{"top":316,"conector":120},"Moto G31":{"boa":339,"top":497,"conector":120},"Moto G32":{"top":290,"conector":120},"Moto G34 5G":{"top":312,"conector":120},"Moto G35 5G":{"top":330,"conector":120},"Moto G41":{"boa":314,"top":448,"conector":120},"Moto G42":{"boa":286,"top":481,"conector":120},"Moto G47 5G":{"conector":120},"Moto G50 5G":{"conector":120},"Moto G51 5G":{"conector":120},"Moto G52":{"boa":359,"top":608,"conector":120},"Moto G53 5G":{"top":315,"conector":120},"Moto G54 5G":{"top":315,"conector":120},"Moto G55 5G":{"top":315,"conector":120},"Moto G56 5G":{"top":294,"conector":127},"Moto G60":{"top":321,"conector":120},"Moto G60s":{"top":316,"conector":120},"Moto G62 5G":{"top":290,"conector":120},"Moto G67 5G":{"conector":120},"Moto G71 5G":{"boa":304,"top":522,"conector":120},"Moto G73 5G":{"top":321,"conector":120},"Moto G75 5G":{"conector":120},"Moto G77 5G":{"conector":120},"Moto G82 5G":{"boa":359,"top":608,"conector":120},"Moto G84 5G":{"boa":345,"top":611,"conector":120},"Moto G85 5G":{"conector":120},"Moto G86 5G":{"conector":120},"Moto G100":{"conector":120},"Moto G200 5G":{"conector":120},"Moto G Max 5G":{"conector":120},"Moto E5":{"top":286,"conector":120},"Moto E5 Play":{"conector":120},"Moto E5 Plus":{"conector":120},"Moto E6 Play":{"conector":120},"Moto E6 Plus":{"top":275,"conector":120},"Moto E6s":{"top":280,"conector":120},"Moto E7":{"boa":269,"top":304,"conector":120},"Moto E7 Plus":{"top":268,"conector":120},"Moto E7 Power":{"top":271,"conector":120},"Moto E13":{"top":316,"conector":120},"Moto E14":{"top":315,"conector":120},"Moto E15":{"top":290,"conector":120},"Moto E20":{"top":300,"conector":120},"Moto E22":{"top":316,"conector":120},"Moto E32":{"top":279,"conector":120},"Moto E40":{"conector":120},"One":{"top":310,"conector":120},"One Action":{"conector":120},"One Fusion":{"top":319,"conector":120},"One Fusion+":{"conector":120},"One Hyper":{"conector":120},"One Macro":{"top":272,"conector":120},"One Vision":{"conector":120},"One Zoom":{"conector":120},"Edge":{"conector":120},"Edge+":{"conector":120},"Edge 20":{"conector":120},"Edge 20 Lite":{"boa":312,"top":553,"conector":120},"Edge 20 Pro":{"conector":120},"Edge 30":{"boa":290,"top":565,"conector":120},"Edge 30 Fusion":{"conector":120},"Edge 30 Neo":{"boa":421,"top":723,"conector":120},"Edge 30 Pro":{"conector":120},"Edge 30 Ultra":{"conector":120},"Edge 40":{"top":599,"conector":120},"Edge 40 Neo":{"top":599,"conector":120},"Edge 50":{"boa":417,"conector":120},"Edge 50 Fusion":{"conector":120},"Edge 50 Neo":{"conector":120},"Edge 50 Pro":{"boa":417,"conector":120},"Edge 50 Ultra":{"conector":120},"Edge 60":{"conector":120},"Edge 60 Fusion":{"conector":120},"Edge 60 Neo":{"conector":120},"Edge 60 Pro":{"conector":120},"Edge 70":{"conector":120},"Edge 70 Fusion":{"conector":120},"Edge 70 Pro":{"conector":120},"Razr 40":{"conector":120},"Razr 40 Ultra":{"conector":120},"Razr 50":{"conector":120},"Razr 50 Ultra":{"conector":120},"Razr 60":{"conector":120},"Razr 60 Ultra":{"conector":120},"Razr 70":{"conector":120},"Razr 70 Ultra":{"conector":120},"Razr Fold":{"conector":120},"Signature":{"conector":120}},"Xiaomi":{"Redmi 9":{"top":308,"conector":120},"Redmi 9A":{"top":312,"conector":120},"Redmi 9C":{"top":312,"conector":120},"Redmi 10":{"top":288,"conector":120},"Redmi 10A":{"top":312,"conector":120},"Redmi 10C":{"boa":275,"top":308,"conector":120},"Redmi 12":{"top":330,"conector":120},"Redmi 12C":{"top":318,"conector":120},"Redmi 13":{"top":298,"conector":120},"Redmi 13C":{"top":326,"conector":120},"Redmi 14C":{"top":333,"conector":120},"Redmi 15":{"conector":120},"Redmi 15C":{"top":329,"conector":120},"Redmi A1":{"conector":120},"Redmi A2":{"conector":120},"Redmi A3":{"top":283,"conector":120},"Redmi A5":{"top":314,"conector":120},"Redmi Note 8":{"top":327,"conector":120},"Redmi Note 8 Pro":{"top":280,"conector":120},"Redmi Note 9":{"top":281,"conector":120},"Redmi Note 9S":{"top":377,"conector":120},"Redmi Note 9 Pro":{"top":275,"conector":120},"Redmi Note 10":{"boa":319,"top":529,"conector":120},"Redmi Note 10S":{"boa":319,"top":529,"conector":120},"Redmi Note 10 Pro":{"boa":280,"top":497,"conector":120},"Redmi Note 11":{"boa":349,"top":548,"conector":120},"Redmi Note 11S":{"boa":279,"top":548,"conector":120},"Redmi Note 11 Pro":{"boa":346,"conector":120},"Redmi Note 12":{"boa":320,"top":529,"conector":120},"Redmi Note 12S":{"boa":279,"top":548,"conector":120},"Redmi Note 12 Pro":{"boa":346,"top":607,"conector":120},"Redmi Note 13":{"boa":343,"top":555,"conector":120},"Redmi Note 13 Pro":{"boa":350,"conector":120},"Redmi Note 13 Pro+":{"boa":473,"conector":120},"Redmi Note 14":{"boa":352,"top":536,"conector":120},"Redmi Note 14 Pro":{"conector":120},"Redmi Note 14 Pro+":{"conector":134},"Redmi Note 15":{"conector":120},"Redmi Note 15 Pro":{"conector":120},"Redmi Note 15 Pro+":{"conector":120},"Poco X3 NFC":{"top":300,"conector":120},"Poco X3 Pro":{"top":300,"conector":120},"Poco X4 Pro":{"boa":346,"conector":120},"Poco X5":{"boa":320,"top":529,"conector":120},"Poco X5 Pro":{"boa":343,"top":607,"conector":120},"Poco X6":{"boa":428,"conector":120},"Poco X6 Pro":{"boa":424,"top":657,"conector":120},"Poco X7":{"conector":120},"Poco X7 Pro":{"conector":120},"Poco X8 Pro":{"conector":120},"Poco F3":{"boa":426,"conector":120},"Poco F4":{"boa":314,"conector":120},"Poco F5":{"boa":299,"top":470,"conector":120},"Poco F6":{"conector":120},"Poco F7":{"conector":120},"Poco F8 Pro":{"conector":120},"Poco M3":{"top":316,"conector":120},"Poco M4 Pro":{"boa":349,"top":548,"conector":120},"Poco M5":{"top":316,"conector":120},"Poco M5s":{"boa":286,"top":457,"conector":120},"Poco M6 Pro":{"top":298,"conector":126},"Poco M8":{"conector":120},"Poco C65":{"top":326,"conector":120},"Poco C75":{"top":333,"conector":120},"Poco C85":{"top":329,"conector":120},"Mi 9":{"boa":225,"conector":120},"Mi 9T":{"conector":120},"Mi 10T":{"conector":120},"Mi 11 Lite":{"conector":120},"Mi 11":{"conector":120},"Xiaomi 11T":{"conector":120},"Xiaomi 11T Pro":{"conector":120},"Xiaomi 12":{"conector":120},"Xiaomi 12 Lite":{"conector":120},"Xiaomi 12T":{"boa":300,"top":684,"conector":120},"Xiaomi 13":{"conector":120},"Xiaomi 13 Lite":{"top":725,"conector":120},"Xiaomi 13T":{"conector":120},"Xiaomi 14":{"conector":120},"Xiaomi 14T":{"conector":120},"Xiaomi 14T Pro":{"conector":120},"Xiaomi 15":{"conector":120},"Xiaomi 15T":{"conector":120},"Xiaomi 15T Pro":{"conector":120}}}};
const PRECO_VALE_DIAS=5;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const seloGarantia=()=>$('#selo-garantia').content.firstElementChild.cloneNode(true);
$$('[data-selo]').forEach(e=>e.replaceWith(seloGarantia()));
const norm=t=>t.toLowerCase().normalize('NFD').replace(/[^a-z0-9+]/g,'');
let modo='orc';
const agora=()=>new Date(Date.now()-3*36e5); // São Paulo (UTC-3), lido com getUTC*
const util=d=>d.getUTCDay()%6!==0&&!DATAS_FECHADAS.some(f=>d.toISOString().slice(0,10).endsWith(f));
const val=n=>$(`input[name=${n}]:checked`)?.value||'';
const pecas=()=>$$('input[name=peca]:checked').map(i=>i.value);
const fmt=iso=>new Date(iso+'T12:00Z').toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'2-digit',timeZone:'UTC'}).replace('.','');

function montaDias(){
 const n=agora(),out=[];
 for(let i=0;out.length<LOJA.diasNaAgenda&&i<60;i++){
  const d=new Date(n.getTime()+i*864e5);
  if(util(d)&&!(i===0&&n.getUTCHours()>=LOJA.fecha-1))out.push(d.toISOString().slice(0,10));
 }
 $('#dias').innerHTML=out.map((d,i)=>`<label><input type="radio" name="dia" value="${d}" ${i?'':'checked'}><span>${fmt(d)}</span></label>`).join('');
 montaHoras();
}
function montaHoras(){
 const n=agora(),hoje=val('dia')===n.toISOString().slice(0,10),ant=val('hora');let h='';
 for(let i=LOJA.abre;i<LOJA.fecha;i++)if(!hoje||i>n.getUTCHours()){const v=i+'h';h+=`<label><input type="radio" name="hora" value="${v}" ${v===ant?'checked':''}><span>${v}</span></label>`}
 $('#horas').innerHTML=h;
}
// null: sem modelo digitado; {}: modelo sem preço
function registro(marcaDe=$('#marca').value,modeloDe=$('#modelo').value){
 const mm=marcaDe.startsWith('Apple')?'Apple':marcaDe,q=norm(modeloDe);
 if(!q||semModelo(modeloDe))return null;
 if(Date.now()-Date.parse(PRECOS.atualizado)>PRECO_VALE_DIAS*864e5)return {};
 const t=PRECOS.precos[mm]||{},todos=Object.values(APARELHOS[mm]||{}).join(',').split(',');
 const igual=(x,y)=>norm(x)===y||norm(x.replace(/^(Galaxy|iPhone|Moto) /,''))===y;
 // "G54" vale como "G54 5G" só quando não existe outra versão do mesmo modelo
 const k=Object.keys(t).find(x=>igual(x,q))||(todos.some(x=>igual(x,q)||igual('Galaxy '+x,q))?null:Object.keys(t).find(x=>igual(x,q+'5g')));
 return k?t[k]:{};
}
// uma letra só mostra a linha Galaxy dessa letra ("S": Galaxy S), quando ela existe
const linhaDaLetra=q=>q.length===1&&APARELHOS.Samsung['Galaxy '+q.toUpperCase()]?'Galaxy '+q.toUpperCase():'';
// busca pelo começo do nome, ignorando espaços e maiúsculas
function comeca(nome,q,marcaDe){
 const curto=norm(nome.replace(/^(Galaxy|iPhone|Moto|Redmi|Poco|Xiaomi) /,''));
 return !q||curto.startsWith(q)||(q.length>1&&(norm(nome).startsWith(q)||norm(marcaDe+nome).startsWith(q)||norm(marcaDe+nome.replace(/^(Galaxy|iPhone|Moto) /,'')).startsWith(q)));
}
// palavras que aparecem na lista de modelos, para aceitar um erro de digitação nelas
const PALAVRAS=[...new Set(['apple','iphone','samsung','motorola','xiaomi',...Object.values(APARELHOS).flatMap(l=>[...Object.keys(l),...Object.values(l)]).join(' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').match(/[a-z]{4,}/g)])];
// uma letra trocada, a mais, a menos ou duas invertidas
function umErro(a,b){
 if(Math.abs(a.length-b.length)>1)return false;
 let i=0;while(i<a.length&&a[i]===b[i])i++;
 return a.slice(i+1)===b.slice(i+1)||a.slice(i)===b.slice(i+1)||a.slice(i+1)===b.slice(i)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
}
// "galaxi a15" vira "galaxy a15". Só usado quando a busca como foi digitada não acha nada.
function corrige(texto){
 const t=texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const acerta=w=>{if(PALAVRAS.includes(w))return w;const c=PALAVRAS.filter(p=>umErro(w,p));return c.length===1?c[0]:''};
 return t.replace(/[a-z]{4,}/g,(w,i)=>{
  if(PALAVRAS.includes(w))return w;
  const depois=t.slice(i+w.length);
  if(!depois&&PALAVRAS.some(p=>p.startsWith(w)))return w; // ainda está digitando
  // sem espaço, a letra da linha vem colada: "galaxia15"
  if(/^\d/.test(depois)&&/[asmjz]$/.test(w)){const base=acerta(w.slice(0,-1));if(base)return base+w.slice(-1)}
  return acerta(w)||w;
 });
}
const NAO_SEI='Não sei meu modelo';
const semModelo=v=>norm(v)===norm(NAO_SEI);
// marca e modelo sem repetir: "iPhone 13", "Moto G54", "Samsung Galaxy A15"
const JA_DIZ_A_MARCA={'Apple (iPhone)':/^iphone/i,Apple:/^iphone/i,Motorola:/^moto(rola)?\b/i,Xiaomi:/^xiaomi\b/i,Samsung:/^samsung\b/i};
const nomeAparelho=(marca,modelo)=>semModelo(modelo)?(marca&&marca!=='Outra'?marca+', não sei o modelo':NAO_SEI):JA_DIZ_A_MARCA[marca]?.test(modelo)?modelo:[marca,modelo].filter(Boolean).join(' ');
// 6. a linha Galaxy A é grande: vira uma linha por faixa (A01 a A07, A10 a A17...)
function faixas(linha,modelos){
 if(linha!=='Galaxy A')return [[linha,modelos]];
 const grupos=new Map(),numero=x=>x.match(/A\d+/)[0];
 for(const x of modelos){const d=Math.min(+numero(x)[1],7);grupos.set(d,[...(grupos.get(d)||[]),x])}
 return [...grupos.values()].map(g=>{const de=numero(g[0]),ate=numero(g.at(-1));return [de===ate?'Galaxy '+de:de+' a '+ate,g]});
}
// texto curto de preço para as listas; guardado para não refazer a conta a cada letra
const cachePreco=new Map();
function precoCurto(marcaDe,nome,soConector,soBateria){
 const chave=[PRECOS.atualizado,marcaDe,nome].join('|');
 if(!cachePreco.has(chave))cachePreco.set(chave,registro(marcaDe,nome));
 const r=cachePreco.get(chave),v=soBateria?0:soConector?r.conector:r.boa||r.top;
 return v?(soConector?'conector ':'tela ')+reais(v):'consultar';
}
function precoTela(){const r=registro(),p=pecas();if(!r||!p.includes('Tela'))return null;const o={};for(const k of ['boa','top'])if(r[k])o[k]=r[k];return r.boa||r.top?o:0}
function precoConector(){const r=registro();return !r||!pecas().includes('Conector de carga')?null:r.conector||0}
const reais=v=>'R$\u00a0'+v.toLocaleString('pt-BR');
const OPCAO={boa:['Tela boa','Resolve o problema e cabe no bolso.'],top:['Tela top','A nossa melhor em imagem, brilho e toque.']};
let precoVisto='';
function precoFinal(){const v=precoTela();if(!v||!comPrioridade())return v;const o={};for(const k in v)o[k]=v[k]+TAXA_PRIORIDADE;return o}
function escolhida(){const v=precoTela();return v?val('opcao')||(v.boa&&v.top?'':v.top?'top':'boa'):''}
function mostraPreco(){
 const v=precoFinal(),c=precoConector(),bat=pecas().includes('Bateria')&&!!$('#modelo').value.trim()&&!semModelo($('#modelo').value),pr=comPrioridade(),ver=JSON.stringify(v)+$('#modelo').value,obs=[];
 $('#preco').hidden=v===null&&c===null&&!bat;if($('#preco').hidden)return;
 const semValor=!v&&!c&&!!$('#modelo').value.trim()&&!semModelo($('#modelo').value);$('#p-zap').hidden=!semValor;
 if(semValor)$('#p-zap').href='https://wa.me/'+LOJA.whatsapp+'?text='+encodeURIComponent(['Olá! Quero saber o preço do conserto.',pecas().length&&'Defeito: '+pecas().join(', '),'Aparelho: '+nomeAparelho($('#marca').value,$('#modelo').value.trim())].filter(Boolean).join('\n'));
 $('#p-op').hidden=!(v&&v.boa&&v.top);
 $('#p-val').textContent=v?'Sua tela nova a partir de '+reais(v.boa||v.top):c?'Conector novo a partir de '+reais(c+(pr?TAXA_PRIORIDADE:0)):'Peça o valor '+(v===0?'da sua tela':c===0?'do conector':'da sua bateria');
 if(ver!==precoVisto){
  precoVisto=ver;const antes=val('opcao');
  $('#p-op').innerHTML=v&&v.boa&&v.top?['boa','top'].map(o=>`<label><input type="radio" name="opcao" value="${o}" ${o===antes?'checked':''}><span><b>${OPCAO[o][0]}</b><strong>${reais(v[o])}</strong><small>${OPCAO[o][1]}</small></span></label>`).join(''):'';
 }
 if(v&&c)obs.push('Conector de carga: mais '+reais(c)+'. Os dois juntos a partir de '+reais(total())+'.');
 if(v===0&&c)obs.push('Tela: a gente passa o valor no WhatsApp.');
 if(v&&c===0)obs.push('Conector: a gente passa o valor no WhatsApp.');
 if(bat)obs.push('Bateria: o preço muda bastante de um modelo para outro. A gente passa o valor no WhatsApp.');
 if(!v&&!c&&!bat)obs.push('A gente responde com o preço desse modelo no WhatsApp.');
 if(pr)obs.push(v||c?'Já com '+reais(TAXA_PRIORIDADE)+' de prioridade.':'Some '+reais(TAXA_PRIORIDADE)+' de prioridade.');
 $('#p-obs').replaceChildren(...obs.map(t=>{const e=document.createElement('span');e.textContent=t;return e}));
}
function total(){const v=precoFinal(),e=escolhida();return v[e]||v.boa||v.top?(v[e]||v.boa||v.top)+(precoConector()||0):0}
function textoPreco(){
 const v=precoFinal(),c=precoConector(),pr=comPrioridade(),f=pr?' (já com a prioridade)':'';let t='';
 if(v){const e=escolhida();t+=!(v.boa&&v.top)?'\nTela: a partir de '+reais(v[e])+f:e?'\nOpção: '+OPCAO[e][0]+', a partir de '+reais(v[e])+f:'\nOpções: Tela boa a partir de '+reais(v.boa)+' ou Tela top a partir de '+reais(v.top)+f}
 if(c)t+='\nConector de carga: a partir de '+reais(c+(pr&&!v?TAXA_PRIORIDADE:0))+(v?'':f);
 if(v&&c)t+='\nTudo junto: a partir de '+reais(total())+f;
 if(pecas().includes('Bateria'))t+='\nBateria: quero saber o valor';
 return t;
}
const comPrioridade=()=>$('#prio').checked&&!$('#cx-prio').hidden;
function linhas(){
 const l=[['Conserto',pecas().join(', ')],['Aparelho',nomeAparelho($('#marca').value,$('#modelo').value.trim())]];
 if(modo==='age')l.push(['Dia',val('dia')&&fmt(val('dia'))],['Horário',val('hora')]);
 else if(val('quando'))l.push(['Para quando',val('quando')]);
 if(comPrioridade())l.push(['Prioridade','Sim, + '+reais(TAXA_PRIORIDADE)]);
 l.push(['Nome',$('#nome').value.trim()]);return l;
}
const DIAG={'Tela':'Vidro trincado, manchas, listras ou toque falhando.','Bateria':'Carga que acaba rápido ou celular que desliga sozinho.','Conector de carga':'Cabo frouxo ou celular que não carrega.'};
function pinta(){
 $('#cx-prio').hidden=modo==='orc'&&val('quando')==='Só pesquisando';
 const p=pecas(),dg=p.filter(x=>DIAG[x]);
 const td=dg.length>1?dg.join(', ').replace(/, ([^,]*)$/,' e $1')+' no mesmo pedido.':dg.length?DIAG[dg[0]]:'Pode marcar mais de um.';
 if($('#diag').textContent!==td)$('#diag').textContent=td;
 $$('.pecas button').forEach(b=>b.setAttribute('aria-pressed',p.includes(b.dataset.p)));
 $$('.peca').forEach(g=>g.classList.toggle('on',p.includes(g.dataset.p)));
 const dl=$('#r');dl.textContent='';
 linhas().forEach(([k,v])=>{const d=document.createElement('div'),t=document.createElement('dt'),x=document.createElement('dd');t.textContent=k;x.textContent=v||'A preencher';d.append(t,x);dl.append(d)});
 mostraPreco();$('#pronto').hidden=true;$('#env').hidden=false;
 document.body.classList.toggle('tem-tela',p.includes('Tela'));
 document.dispatchEvent(new Event('pinta'));
}
function trocaModo(m){
 modo=m;const a=m==='age';
 $('#t-orc').setAttribute('aria-selected',!a);$('#t-age').setAttribute('aria-selected',a);
 $('#form').setAttribute('aria-labelledby',a?'t-age':'t-orc');
 $('#agenda').hidden=!a;$('#prazo').hidden=a;$('#r-tit').textContent=a?'Seu horário':'Seu orçamento';
 $('#r-nota').textContent=a?'O horário fica reservado quando a loja confirmar pelo WhatsApp.':'A loja confirma o valor pelo WhatsApp.';
 pinta();
}
function marca(p,liga){const i=$(`input[name=peca][value="${p}"]`);i.checked=liga??!i.checked;pinta()}
$$('.pecas button,.peca').forEach(b=>b.addEventListener('click',()=>marca(b.dataset.p)));
$$('[data-ir]').forEach(b=>b.addEventListener('click',()=>{marca(b.dataset.ir,true);trocaModo('orc');$('#pedido').scrollIntoView()}));
$$('[data-modo]').forEach(b=>b.addEventListener('click',()=>trocaModo(b.dataset.modo)));
$('#t-orc').onclick=()=>trocaModo('orc');$('#t-age').onclick=()=>trocaModo('age');
$('#form').addEventListener('input',e=>{if(e.target.name==='dia')montaHoras();const k=e.target.name||e.target.id;const er=$('#e-'+k);if(er)er.textContent='';pinta()});
$('#form').addEventListener('submit',e=>{
 e.preventDefault();
 const f={peca:!pecas().length&&'Escolha pelo menos uma opção.',marca:!$('#marca').value&&!semModelo($('#modelo').value)&&'Escolha a marca.',modelo:/^(n[ãa]o\s*sei)?$/i.test($('#modelo').value.trim())&&'Escreva o modelo do aparelho.',dia:modo==='age'&&!val('dia')&&'Escolha o dia.',hora:modo==='age'&&!val('hora')&&'Escolha o horário.',nome:!$('#nome').value.trim()&&'Escreva seu nome.'};
 let ruim='';for(const k in f){$('#e-'+k).textContent=f[k]||'';if(f[k]&&!ruim)ruim=k}
 if(ruim){($('#'+ruim)||$(`input[name=${ruim}]`))?.focus();return}
 const o=$('#obs').value.trim();
 const msg=(modo==='age'?'Olá! Quero agendar um horário na Polibit Cell.':'Olá! Quero um orçamento da Polibit Cell.')+'\n\n'+linhas().map(([k,v])=>k+': '+v).join('\n')+textoPreco()+(o?'\nO que aconteceu: '+o:'');
 const u='https://wa.me/'+LOJA.whatsapp+'?text='+encodeURIComponent(msg);
 $('#zap').href=u;$('#env').hidden=true;$('#pronto').hidden=false;window.open(u,'_blank','noopener');
});
(()=>{const n=agora(),h=n.getUTCHours();const ab=util(n)&&h>=LOJA.abre&&h<LOJA.fecha;$('#estado').classList.toggle('aberto',ab);$('#estado').textContent=ab?'Aberto agora, até as '+LOJA.fecha+'h':'Fechado agora'})();
let mk='Samsung',listaAberta=false;
function catalogo(){
 let q=norm($('#busca').value);const L=$('#lista');let n=0;L.textContent='';
 if(q&&!Object.entries(APARELHOS).some(([m,ls])=>Object.values(ls).join(',').split(',').some(x=>comeca(m==='Samsung'?'Galaxy '+x:x,q,m))))q=norm(corrige($('#busca').value));
 $$('#marcas button').forEach(b=>b.setAttribute('aria-pressed',!q&&b.textContent===mk));
 // a lista começa fechada; a busca fica sempre à mostra e, digitando, o resultado aparece
 $('#marcas').hidden=!listaAberta;L.hidden=$('#conta').hidden=!listaAberta&&!q;
 $('#ver-todos').hidden=!!q;$('#ver-todos').textContent=listaAberta?'Esconder a lista':'Ver todos os modelos';$('#ver-todos').setAttribute('aria-expanded',listaAberta);
 const so=linhaDaLetra(q);
 for(const m in APARELHOS){if(!q&&m!==mk)continue;
  for(const l in APARELHOS[m]){
   if(so&&(m!=='Samsung'||l!==so))continue;
   const achados=APARELHOS[m][l].split(',').map(x=>m==='Samsung'?'Galaxy '+x:x).filter(x=>comeca(x,q,m));
   if(!achados.length)continue;n+=achados.length;
   for(const [titulo,ms] of faixas(l,achados)){
   const d=document.createElement('details'),h=document.createElement('summary'),t=document.createElement('h3'),c=document.createElement('span'),o=document.createElement('div');d.className='linha';d.open=!!q;if(!q)d.name='linha';o.className='op';t.textContent=titulo;c.textContent=ms.length+(ms.length===1?' modelo':' modelos');h.append(t,c);
   ms.forEach(x=>{const b=document.createElement('button');b.type='button';b.textContent=x.replace(/^Galaxy /,'');const pc=document.createElement('small');pc.textContent=precoCurto(m,x);b.append(pc);b.setAttribute('aria-label','Pedir orçamento: '+m+' '+x);
    b.onclick=()=>{$('#marca').value=m==='Apple'?'Apple (iPhone)':m;$('#modelo').value=x;$('#e-marca').textContent=$('#e-modelo').textContent='';$('#busca').value='';catalogo();pinta();$('#pedido').scrollIntoView()};o.append(b)});
   d.append(h,o);L.append(d)}}}
 $('#conta').textContent=n?n+(n===1?' modelo. ':' modelos. ')+(q?'Toque no seu para pedir orçamento.':'Toque na linha para ver os aparelhos.'):'Esse modelo não está na lista. Escreva o nome dele no pedido de orçamento, logo abaixo.';
}
$('#marcas').innerHTML=Object.keys(APARELHOS).map(m=>`<button type="button">${m}</button>`).join('');
$$('#marcas button').forEach(b=>b.onclick=()=>{mk=b.textContent;$('#busca').value='';catalogo()});
$('#busca').addEventListener('input',catalogo);
$('#ver-todos').onclick=()=>{listaAberta=!listaAberta;catalogo()};
$('#v-prio').textContent='+ '+reais(TAXA_PRIORIDADE);catalogo();montaDias();trocaModo('orc');
if(location.protocol.startsWith('http'))fetch('precos.json',{cache:'no-cache'}).then(x=>x.ok?x.json():null).then(j=>{if(j&&j.precos&&Date.parse(j.atualizado)>Date.parse(PRECOS.atualizado)){PRECOS=j;catalogo();pinta()}}).catch(()=>{});
// topo: "Acompanhar conserto" se couber em uma linha; senão, só "Acompanhar" (mede, porque a letra do celular varia)
function ajustaTopo(){const w=$('header .w');w.classList.remove('curto');if(innerWidth<360||w.scrollWidth>w.clientWidth)w.classList.add('curto')}
addEventListener('load',ajustaTopo);addEventListener('resize',ajustaTopo);document.fonts?.ready.then(ajustaTopo);

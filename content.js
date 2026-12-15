// TransMaster Content Script

// Guard against duplicate injection
// After extension reload/update, the old _transmasterLoaded flag persists on
// the window object but the old script context is dead (chrome.runtime disconnected).
// We must detect this and allow re-initialization.
(function () {
    let shouldInit = false;
    if (!window._transmasterLoaded) {
        shouldInit = true;
    } else {
        // Check if existing context is still alive
        try {
            // If extension was reloaded, chrome.runtime.id becomes undefined
            if (!chrome.runtime?.id) {
                shouldInit = true;
            }
        } catch (e) {
            shouldInit = true;
        }
    }
    if (!shouldInit) {
        console.log('TransMaster already loaded, skipping re-init');
        return;
    }
    window._transmasterLoaded = true;

    // Han characters with distinct simplified forms, generated from the Windows Chinese conversion table.
    const traditionalForms = /[丟並亂亙亞伋伕佇佈佔佪併來侖侶侷俁係俠倀倆倉個們倖倣倫偉側偵偺偽傑傖傘備傢傭傯傳傴債傷傾僂僅僇僉僑僕僥僨僱價儀儂億儅儈儉儐儔儕儘償優儲儷儸儺儻儼兇兌兒兗內兩冊冑冪凈凍凜凱別刪剄則剋剎剛剝剮剴創剷劃劇劉劊劌劍劑劻勁動勗務勛勝勞勢勣勦勱勵勸勻匭匯匱區協卹卻厙厭厲厴參叢吋吳吶呂呎咼員唄唸問啞啟啣喚喪喫喬單喲嗆嗇嗎嗚嗩嗶嘆嘍嘔嘖嘗嘜嘩嘮嘯嘰嘵嘸噁噓噠噥噦噯噲噴噸噹嚀嚇嚌嚕嚙嚥嚦嚨嚮嚳嚴嚶囀囁囂囅囈囉囌囑囪圇國圍園圓圖團坰埡執堅堊堝堯報場堿塊塋塏塒塗塢塤塵塹墊墑墜墮墳墻墾壇壎壓壘壙壚壞壟壢壩壯壺壽夠夢夾奐奧奩奪奮妝妳姍姦姪娛婁婦婭媧媯媼媽嫗嫵嫻嬈嬋嬌嬙嬝嬡嬤嬪嬰嬸孃孌孫學孿宮寢實寧審寫寬寵寶將專尋對導尷屆屜屝屢層屨屬岡岧峴島峽崍崗崙崠崢崳嵐嵒嶁嶄嶇嶗嶠嶧嶸嶺嶼嶽巋巑巒巔巖巰巹帥師帳帶幀幃幗幘幟幣幫幬幹幾庂庫廁廂廄廈廚廝廟廠廡廢廣廩廬廱廳弒弔弳張強彆彈彊彌彎彙彥彫彿徑從徠復徬徹恆恥悅悵悶悽惡惱惲惻愛愜愨愴愷愾慄慇態慍慘慚慟慣慪慫慮慳慶慼憂憊憐憑憒憚憤憫憮憲憶懇應懌懍懞懟懣懨懲懶懷懸懺懼懾戀戇戉戔戧戩戰戲戶扐扠扢扺抃抆抎抴拋挶挾捍捨捫捲掃掄掙掛採揀揚換揮揹搆損搖搗搟搶摑摜摟摯摳摶摻撈撐撓撚撟撢撣撥撫撲撳撻撾撿擁擄擇擊擋擔據擠擣擬擯擰擱擲擴擷擺擻擼擾攄攆攏攔攖攙攛攜攝攢攣攤攪攬攷敗敘敵數斂斃斕斬斷旂時晉晝晞暈暉暘暢暫暱暸曄曆曇曉曖曠曬書會朧朮杇東枙枴柵桿梔條梟棄棖棗棟棧棲椏楊楓楨業極榦榪榮榿槃構槍槓槧槨槳樁樂樅樑樓標樞樣樸樹樺橈橋機橢橫檁檉檔檜檢檣檯檳檸檻櫃櫓櫚櫛櫝櫞櫟櫥櫧櫨櫪櫬櫳櫸櫺櫻欄權欏欒欖欞欽歎歐歟歡歲歷歸歿殘殞殤殫殮殯殲殺殼毀毆毌毬毿氈氌氣氫氬氳氾汍汎汙決沒沖況洩洶浬浹涇涼淒淚淥淨淪淵淶淺渙減渦測渾湊湞湧湯溈準溝溫溼滄滅滌滎滬滯滲滷滸滾滿漁漚漢漣漬漲漸漿潁潑潔潛潟潤潯潰潷潿澀澆澇澗澠澤澩澮澱濁濃濕濘濛濟濤濫濰濱濺濼濾瀅瀆瀉瀋瀏瀕瀘瀝瀟瀠瀧瀨瀰瀲瀾灃灄灑灕灘灝灣灤災為烏烴無煉煒煙煢煥煩煬熒熗熱熾燁燄燈燉燐燒燙燜營燦燬燭燴燼燾爍爐爛爭爺爾牆牘牪牴牽犖犛犢犧狀狹狽猙猶猻獄獅獎獨獪獫獮獰獲獵獷獸獺獻獼玀玆玨珮現琺琿瑋瑣瑤瑩瑪瑯璉璣璦環璽瓊瓏瓔瓖瓚甌甕產甦畝畢畫畬異當疇疊疿痙痠痲痳痺瘋瘍瘓瘞瘡瘧瘺療癆癇癉癘癟癡癢癤癥癩癬癭癮癰癱癲發皚皰皸皺皻盜盞盡監盤盧盪眥眾睏睜睞睪瞇瞞瞭瞼矇矓矚矯砲硃硤硨硯碩碭確碼磚磣磧磯磽礎礙礦礪礫礬礱祅祇祐祕祿禍禎禦禪禮禰禱禿秈稅稈稜稟種稱穀穌積穎穡穢穩穫窩窪窮窯窶窺竄竅竇竊競笻筆筍筧箄箇箋箏節範築篋篠篤篩篳簀簍簑簞簡簣簫簷簽簾籃籌籐籜籟籠籤籥籩籪籬籮籲粵糝糞糢糧糰糲糴糶糾紀紂約紅紆紇紈紉紋納紐紓純紕紗紙級紛紜紡細紱紲紳紹紺紼紿絀終絃組絆絎結絕絛絞絡絢給絨統絲絳絹綁綃綆綈綏經綜綞綠綢綣綬維綰綱網綴綵綸綹綺綻綽綾綿緄緇緊緋緒緗緘緙線緝緞締緡緣緦編緩緬緯緱緲練緶緹緻縈縉縊縋縐縑縚縛縝縞縟縣縫縭縮縯縱縲縳縴縵縶縷縹總績繃繅繆繈繒織繕繚繞繡繢繩繪繫繭繯繰繳繹繼繽繾纈纊續纍纏纓纔纖纘纜缽罈罌罰罵罷羅羆羈羋羥羨義習翹耑耬聖聞聯聰聲聳聵聶職聹聽聾肅脅脈脛脣脧脩脫脹腎腡腦腫腳腸膃膚膠膩膽膾膿臉臍臏臘臚臟臠臥臨臺與興舉舊艙艣艤艦艫艱艷艸芐芻苧茍茲荊莊莖莢莧華菴萇萊萬萵葉葒著葦葯葷蒔蒞蒼蓀蓋蓮蓯蓽蔆蔔蔞蔣蔥蔦蔭蕁蕆蕎蕓蕕蕘蕢蕩蕪蕭蕷薈薊薌薑薔薟薦薧薩薺藍藎藝藥藪藶藷藹藺蘄蘆蘇蘊蘋蘗蘚蘞蘢蘭蘺蘿處虛虜號虧蛺蛻蜆蝕蝦蝸螄螞螢螻蟄蟈蟣蟬蟯蟲蟶蟻蠅蠆蠐蠑蠔蠟蠣蠱蠶蠻衊術衛衝衹袞裊裏補裝裡製複褲褳褸褻襖襝襠襤襪襬襯襲覈見規覓視覘覡覦親覬覯覲覷覺覽覿觀觔觴觶觸訂訃計訊訌討訐訓訕訖託記訛訝訟訢訣訥訪設許訴訶診註証詁詆詎詐詒詔評詘詛詞詠詡詢詣試詩詫詬詭詮詰話該詳詵詼詿誄誅誆誇誌認誑誒誕誘誚語誠誡誣誤誥誦誨說誰課誶誹誼調諂諄談諉請諍諏諑諒論諗諛諜諞諢諤諦諧諫諭諮諱諳諶諷諸諺諼諾謀謁謂謄謅謊謎謐謔謖謗謙謚講謝謠謨謫謬謳謹謾證譎譏譖識譙譚譜譟譫譯議譴護譽讀變讎讒讓讕讖讚讜讞豈豎豐豔豬貍貓貝貞負財貢貧貨販貪貫責貯貰貲貳貴貶買貸貺費貼貽貿賀賁賂賃賄賅資賈賊賑賒賓賕賚賜賞賠賡賢賣賤賦賧質賬賭賴賺賻購賽賾贄贅贈贊贍贏贐贓贖贗贛趕趙趨趲跡跼踐踡踫踴蹌蹕蹠蹣蹤蹺躉躊躋躍躑躒躓躕躚躡躥躦躪軀車軋軌軍軒軔軛軟軫軸軹軺軻軼軾較輅輇載輊輒輓輔輕輛輜輝輞輟輥輦輩輪輯輳輸輻輾輿轂轄轅轆轉轍轎轔轟轡轢轤辦辭辮辯農迆迴迺逕這連週進遊運過達違遙遜遞遠適遲遷選遺遼邁還邇邊邏邐郃郟郵鄆鄉鄒鄔鄖鄧鄭鄰鄲鄴鄶鄺酈醃醜醞醫醬釀釁釃釅釋釐釓釔釕釗釘釙針釣釤釦釧釩釬釵釷釹鈀鈁鈄鈉鈍鈐鈑鈔鈕鈞鈣鈥鈦鈧鈮鈰鈳鈴鈷鈸鈹鈺鈽鈾鈿鉀鉅鉆鉈鉉鉋鉍鉑鉗鉚鉛鉞鉤鉦鉬鉭鉸鉺鉻鉿銀銃銅銑銓銖銘銚銜銠銣銥銦銨銩銪銫銬銲銳銷銹銻銼鋁鋃鋅鋇鋌鋏鋒鋝鋟鋤鋦鋨鋪鋮鋯鋰鋱鋸鋼錁錄錆錈錐錒錕錘錙錚錛錟錠錢錦錨錫錮錯錳錶錸鍆鍇鍊鍋鍍鍔鍘鍛鍤鍥鍬鍰鍵鍶鍺鍾鎂鎊鎔鎖鎗鎘鎢鎣鎦鎧鎩鎪鎬鎮鎰鎳鎵鏃鏇鏈鏌鏍鏑鏗鏘鏜鏝鏞鏟鏡鏢鏤鏨鏵鏷鏹鏽鐃鐉鐋鐐鐒鐓鐔鐘鐙鐠鐨鐫鐮鐲鐳鐵鐸鐺鐽鐿鑄鑊鑌鑑鑒鑠鑣鑤鑭鑰鑲鑷鑼鑽鑾鑿長門閂閃閆閉開閌閎閏閑閒間閔閘閡閣閤閥閨閩閫閬閭閱閶閹閻閼閽閾閿闃闆闈闊闋闌闐闔闕闖關闞闡闢闥阨阯陘陜陝陣陰陳陸陽隄隉隊階隕際隨險隱隴隸隻雋雖雙雛雜雞離難雲電霑霤霧霽靂靄靈靚靜靦靨鞏鞦韁韃韆韉韋韌韓韙韜韞韻響頁頂頃項順頇須頊頌頎頏預頑頒頓頗領頜頡頤頦頭頰頷頸頹頻顆題額顎顏顓願顙顛類顢顥顧顫顯顰顱顳顴風颮颯颱颳颶颺颼飄飆飛飢飩飪飫飭飯飲飴飼飽飾餃餅餉養餌餑餒餓餘餚餛餞餡館餳餵餼餽餾餿饃饅饈饉饋饌饑饒饗饜饞馬馭馮馱馳馴駁駐駑駒駔駕駘駙駛駝駟駢駭駱駿騁騅騍騎騏騖騙騫騭騮騰騶騷騸騾驀驁驂驃驄驅驊驍驏驕驗驚驛驟驢驤驥驪骯髏髒體髕髖髮鬆鬍鬚鬢鬥鬧鬨鬩鬮鬱魎魘魚魯魴魷鮐鮑鮒鮚鮞鮪鮫鮭鮮鯀鯁鯇鯉鯊鯔鯖鯛鯡鯢鯤鯧鯨鯪鯫鯰鯽鰈鰉鰍鰒鰓鰣鰥鰨鰩鰭鰱鰲鰳鰷鰹鰻鰾鱈鱉鱒鱔鱖鱗鱘鱟鱧鱭鱷鱸鱺鳥鳧鳩鳳鳴鳶鴆鴇鴉鴕鴛鴝鴟鴣鴦鴨鴯鴰鴻鴿鵂鵑鵒鵓鵜鵝鵠鵡鵪鵬鵯鵲鶇鶉鶘鶚鶩鶯鶱鶴鶻鶼鶿鷂鷓鷗鷙鷚鷥鷦鷯鷲鷳鷴鷸鷹鷺鸕鸚鸛鸝鸞鹵鹹鹺鹼鹽麗麥麩麵麼黃黌點黨黲黴黷黽黿鼇鼉鼕鼴齊齋齏齒齔齙齜齟齠齡齣齦齧齪齬齲齷龍龐龔龕龜龦龧龨龩龪龫龬龭龮龯龰龱龲龳龴龵龶龷龸龹龺龻龼龽龾龿鿀鿁鿂鿃鿄鿅鿆鿇鿈鿉鿊鿋鿌鿍鿎鿏鿐鿑鿒鿓鿔鿕鿖鿗鿘鿙鿚鿛鿜鿝鿞鿟鿠鿡鿢鿣鿤鿥鿦鿧鿨鿩鿪鿫鿬鿭鿮鿯鿰鿱鿲鿳鿴鿵鿶鿷鿸鿹鿺鿻鿼鿽鿾鿿]/u;
    function languageHint(element) {
        const hint = element?.closest('[lang]')?.lang || '';
        if (hint) return hint;
        const nearby = element?.closest('p,li,article,section,div')?.textContent || '';
        return /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(nearby.slice(0,500)) ? 'ja' : '';
    }

    // Capturing the address keeps odd split entries available for exact local restoration.
    const addressPattern = /((?:https?:\/\/|\/\/)[^\s<>"'，。！？、；（）「」]+|(?<![\w@-])(?:[a-z0-9_.+-]{1,64}@)?(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:xn--[a-z0-9-]+|[a-z]{2,63})(?![\w-])(?::\d{1,5})?(?:[/?#][^\s<>"'，。！？、；（）「」]*)?)/giu;

    function prose(text) {
        return text.replace(addressPattern, ' ');
    }

    async function matchesTargetLanguage(text, targetLang, hint) {
        text = prose(text);
        const letters = text.replace(/[^\p{L}]/gu, '');
        if (!letters) return true;
        const han = letters.match(/\p{Script=Han}/gu)?.length || 0;
        const kana = /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(letters);
        const korean = /\p{Script=Hangul}/u.test(letters);
        const chinese = targetLang === 'zh-CN' || targetLang === 'zh-TW';
        if (chinese && (kana || korean || !han)) return false;
        if (targetLang === 'ja' && kana && !korean) return true;
        if (targetLang === 'ko' && korean && !kana) return true;
        const hasChineseForms = /[这设们说译简体吗请为时网页开关后发线语读]/u.test(letters);
        const sharedHan = han === letters.length && !hasChineseForms;
        if (chinese && sharedHan && /^(ja|ko)\b/i.test(hint) &&
            !/[這們說譯嗎請為時網頁開關後發線語讀]/u.test(letters)) return false;
        if (chinese && han * 2 >= letters.length) {
            return targetLang === 'zh-CN' || (!hasChineseForms && traditionalForms.test(letters));
        }
        try {
            const result = await chrome.i18n.detectLanguage(text.slice(0, 2000));
            const best = result.languages[0];
            if (!best || best.percentage < 90) return false;
            if (chinese) return targetLang === 'zh-CN' && /^zh\b/i.test(best.language);
            return (result.isReliable || hint.split('-')[0] === targetLang) &&
                best.language.split('-')[0] === targetLang;
        } catch {
            return false;
        }
    }

    let selectionAttempt = 0;
    let quickRequest;
    function cancel(id) {
        chrome.runtime.sendMessage({action:'cancel-translation', id}).catch(() => {});
    }

    function invalidateSelection() {
        selectionAttempt++;
        quickRequest?.abort();
        quickRequest = null;
    }

    document.addEventListener('mouseup', (event) => {
        const tooltip = document.getElementById('transmaster-tooltip');
        if (tooltip?.contains(event.target)) return;
        invalidateSelection();
        const attempt = selectionAttempt;
        const selection = window.getSelection();
        const text = selection.toString().trim();
        if (!text) return;
        const anchor = selection.anchorNode;
        const element = anchor?.nodeType === 1 ? anchor : anchor?.parentElement;
        const hint = languageHint(element);
        setTimeout(async () => {
            if (attempt !== selectionAttempt || window.getSelection().toString().trim() !== text) return;
            const {enabled = true, targetLang = 'zh-CN'} = await chrome.storage.sync.get(['enabled','targetLang']);
            if (!enabled || await matchesTargetLanguage(text, targetLang, hint)) return;
            if (attempt === selectionAttempt && window.getSelection().toString().trim() === text)
                showTranslator(text, event.pageX, event.pageY, targetLang, attempt);
        }, 50);
    });

    async function showTranslator(text, x, y, targetLang, attempt) {
        let tooltip = document.getElementById('transmaster-tooltip');
        if (!tooltip) {
            tooltip = document.createElement('div');
            tooltip.id = 'transmaster-tooltip';
            document.body.appendChild(tooltip);
        }

        // Boundary detection to prevent overflow
        const maxLeft = Math.max(0, Math.min(x, window.innerWidth + window.scrollX - 480));
        const maxTop = Math.max(0, Math.min(y + 10, window.innerHeight + window.scrollY - 200));
        tooltip.style.left = `${maxLeft}px`;
        tooltip.style.top = `${maxTop}px`;
        tooltip.style.display = 'block';
        tooltip.innerHTML = '<div class="tm-loading">翻译中...</div>';

        const id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
        const deadline = Date.now() + 15000;
        const controller = quickRequest = new AbortController();
        const slow = setTimeout(() => {
            if (attempt === selectionAttempt) tooltip.textContent = '模型仍在处理…';
        }, 5000);
        const timeout = setTimeout(() => controller.abort(), deadline - Date.now());
        controller.signal.onabort = () => {
            cancel(id);
            clearTimeout(slow);
            clearTimeout(timeout);
            if (attempt === selectionAttempt) tooltip.textContent = '翻译超时，请重试';
        };
        try {
            const fragments = text.split(addressPattern);
            const mixed = fragments.length > 1;
            const words = fragments.filter((part,i) => i % 2 === 0 && /\p{L}/u.test(part));
            const response = await chrome.runtime.sendMessage({
                action:mixed ? 'translate' : 'translate-quick',
                text:mixed ? JSON.stringify([words.map(word => word.trim())]) : text, targetLang, id, deadline
            });
            if (attempt !== selectionAttempt || controller.signal.aborted) return;
            if (mixed && response?.translatedText) {
                const [translated] = JSON.parse(response.translatedText);
                let index = 0;
                tooltip.textContent = fragments.map((part,i) => {
                    if (i % 2 || !/\p{L}/u.test(part)) return part;
                    return part.match(/^\s*/)[0] + translated[index++].trim() + part.match(/\s*$/)[0];
                }).join('');
            } else {
                tooltip.textContent = response?.translatedText || response?.error || '翻译服务无响应';
            }
        } catch (error) {
            if (attempt === selectionAttempt && !controller.signal.aborted) tooltip.textContent = error.message;
        } finally {
            clearTimeout(slow);
            clearTimeout(timeout);
            if (quickRequest === controller) quickRequest = null;
        }
    }

    document.addEventListener('mousedown', (e) => {
        const tooltip = document.getElementById('transmaster-tooltip');
        if (tooltip && !tooltip.contains(e.target)) {
            invalidateSelection();
            tooltip.style.display = 'none';
        }
    });

    // 全文翻译逻辑

    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.action === 'translation-retrying') session?.retrying(request.id);
        if (request.action === 'ping') {
            sendResponse({ pong: true });
            return;
        }
        if (request.action === 'translate-page') {
            console.log('Action: translate-page received');
            sendResponse({ received: true });
            translatePage(request.targetLang);
        }
    });


    let session;
    const originals = new WeakMap();
    const excluded = 'script,style,textarea,pre,code,kbd,var,samp,svg,noscript,[translate="no"],[hidden],#tm-page-progress,#transmaster-tooltip';

    // Approximate the input budget conservatively for CJK and Latin text.
    function pieces(source) {
        const chunks = [];
        let chunk = '', cost = 0;
        for (const sentence of new Intl.Segmenter(undefined, {granularity:'sentence'}).segment(source)) {
            if (cost + sentence.segment.length > 1200 && chunk.trim()) {
                chunks.push(chunk);
                chunk = '';
                cost = 0;
            }
            for (const char of sentence.segment) {
                cost += char.codePointAt(0) < 128 ? 0.5 : 1.5;
                if (cost > 1200 && chunk.trim()) {
                    chunks.push(chunk);
                    chunk = '';
                    cost = 1.5;
                }
                chunk += char;
            }
        }
        if (chunk.trim() || !chunks.length) chunks.push(chunk);
        else chunks[chunks.length - 1] += chunk;
        return chunks;
    }

    function translatePage(lang) {
        session?.stop();
        const panel = createProgressIndicator();
        const label = document.createElement('span');
        panel.append(label);
        function button(title, action) {
            const el = document.createElement('button');
            el.type = 'button';
            el.textContent = title;
            el.onclick = action;
            panel.append(el);
            return el;
        }
        const pending = new Set();
        const failures = new Set();
        const active = new Set();
        let stopped = false, busy = false, written = 0, requests = 0, timer;
        let limitReached = false;
        let dynamic = false;
        const observer = new MutationObserver(records => {
            for (const record of records) {
                if (panel.contains(record.target)) continue;
                if (record.type === 'characterData') collect(record.target);
                else for (const node of record.addedNodes) collect(node);
            }
            if (pending.size) {
                clearTimeout(timer);
                timer = setTimeout(run, 500);
            }
        });

        function stop() {
            stopped = true;
            observer.disconnect();
            clearTimeout(timer);
            pending.clear();
            active.forEach(cancel);
            active.clear();
            stopButton.hidden = retry.hidden = true;
            label.textContent = '已停止 · 已写入 ' + written + ' 段';
        }
        session = {
            stop,
            retrying(id) {
                if (active.has(id)) label.textContent = '翻译服务正在重试…';
            }
        };
        const summary = button('', () => {
            const collapsed = panel.classList.toggle('tm-collapsed');
            summary.setAttribute('aria-expanded', String(!collapsed));
            summary.textContent = collapsed ? failures.size + ' 处未完成' : '收起';
        });
        summary.className = 'tm-summary';
        summary.hidden = true;
        const stopButton = button('停止', stop);
        const retry = button('重试失败段落', () => {
            for (const block of failures) if (block.isConnected) pending.add(block);
            failures.clear();
            run();
        });
        retry.hidden = true;
        button('恢复原文', () => {
            stop();
            const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            while (walker.nextNode()) {
                const node = walker.currentNode;
                const old = originals.get(node);
                if (old && node.data === old.output) node.data = old.source;
                originals.delete(node);
            }
            panel.remove();
        });
        button('关闭', () => { stop(); panel.remove(); });

        const selector = 'p,li,h1,h2,h3,h4,h5,h6,button,td,th,label,div,article,section,body';
        function eligible(node) {
            const el = node.parentElement;
            return el && !el.closest(excluded) && !el.isContentEditable &&
                /\p{L}/u.test(node.data) && el.getClientRects().length;
        }
        function walk(root, visit) {
            const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
            let node = root.nodeType === 3 ? root : walker.nextNode();
            while (node) {
                const el = node.parentElement;
                if (eligible(node))
                    visit(node, el.closest(selector) || el);
                node = walker.nextNode();
            }
        }
        function collect(root) {
            walk(root, (node, block) => {
                const old = originals.get(node);
                if (old?.lang !== lang || old.output !== node.data) pending.add(block);
            });
        }
        function paragraphs(block) {
            const groups = new Map();
            let parts;
            // Keep inline links and emphasis together, but split at visual breaks.
            const walker = document.createTreeWalker(block, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
                acceptNode(node) {
                    if (node.nodeType === Node.ELEMENT_NODE && node.matches(selector)) {
                        parts = null;
                        return NodeFilter.FILTER_REJECT;
                    }
                    return NodeFilter.FILTER_ACCEPT;
                }
            });
            while (walker.nextNode()) {
                const node = walker.currentNode;
                if (node.nodeType === Node.ELEMENT_NODE) {
                    if (node.matches('br,hr,img,figure,table,iframe,video')) parts = null;
                    continue;
                }
                if (!eligible(node)) continue;
                if (!parts) {
                    parts = [];
                    groups.set(node, parts);
                }
                const old = originals.get(node);
                const source = old?.output === node.data ? old.source : node.data;
                parts.push({node, value:node.data, source});
            }
            return groups;
        }

        let lastError = '';
        async function send(rows) {
            if (stopped) return;
            if (requests >= limit) {
                limitReached = true;
                observer.disconnect();
                pending.clear();
                return;
            }
            requests++;
            const id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
            active.add(id);
            const deadline = Date.now() + 65000;
            let timeout;
            try {
                const response = await Promise.race([
                    chrome.runtime.sendMessage({
                        action:'translate', id, deadline, targetLang:lang,
                        text:JSON.stringify(rows.map(row => row.text))
                    }),
                    new Promise((_, reject) => {
                        timeout = setTimeout(() => {
                            cancel(id);
                            reject(new Error('翻译超时'));
                        }, 65000);
                    })
                ]);
                if (stopped) return;
                if (response?.split && rows.length > 1) {
                    const middle = Math.ceil(rows.length / 2);
                    await send(rows.slice(0, middle));
                    await send(rows.slice(middle));
                    return;
                }
                if (response?.split && rows.length === 1 && rows[0].text.length > 1) {
                    const fragments = rows[0].text.map(text => ({text:[text]}));
                    await send(fragments);
                    if (fragments.every(fragment => fragment.output)) {
                        rows[0].output = fragments.map(fragment => fragment.output[0]);
                    }
                    return;
                }
                if (response?.error) throw new Error(response.error);
                const values = JSON.parse(response.translatedText);
                rows.forEach((row, index) => { row.output = values[index]; });
            } catch (error) {
                if (/json|unexpected token|截断|数量不匹配/i.test(error.message)) {
                    lastError = '译文格式异常';
                } else if (/timeout|超时/i.test(error.message)) {
                    lastError = '请求超时';
                } else if (/API Key|401|403/i.test(error.message)) {
                    lastError = '请检查模型配置';
                } else {
                    lastError = '部分内容未能翻译';
                }
            } finally {
                clearTimeout(timeout);
                active.delete(id);
            }
        }

        function prepare(parts, unique) {
            let slots = [];
            let size = 0;
            function flush() {
                if (!slots.length) return;
                const text = slots.map(slot => slot.source.trim());
                const key = JSON.stringify(text);
                if (!unique.has(key)) unique.set(key, {text, size});
                slots.forEach((slot,index) => {
                    slot.row = unique.get(key);
                    slot.index = index;
                });
                slots = [];
                size = 0;
            }
            for (const part of parts) {
                part.slots = part.source.split(addressPattern).flatMap((fragment,i) => {
                    if (i % 2 || !/\p{L}/u.test(fragment)) return [{source:fragment}];
                    return pieces(fragment).map(makeSlot);
                });
            }
            function makeSlot(source) {
                    const cost = Math.ceil(source.length + 0.5 * (source.match(/[^\x00-\x7f]/g)?.length || 0)) + 8;
                    if (size + cost > 2500) flush();
                    const slot = {source};
                    slots.push(slot);
                    size += cost;
                    return slot;
            }
            flush();
        }

        function apply(block, parts, latest) {
            if (!block.isConnected || stopped) return;
            if (!latest || latest.length !== parts.length ||
                latest.some((p,i) => p.node !== parts[i].node || p.value !== parts[i].value)) {
                if (dynamic && !limitReached) collect(block);
                else {
                    failures.add(block);
                    lastError = '网页内容发生变化，请重试';
                }
                return;
            }
            if (parts.some(part => part.slots.some(slot => slot.row && !slot.row.output))) {
                failures.add(block);
                return;
            }
            for (const {node, source, slots} of parts) {
                const output = slots.map(({source,row,index}) => !row ? source :
                    source.match(/^\s*/)[0] + row.output[index].trim() + source.match(/\s*$/)[0]
                ).join('');
                originals.set(node, {source,output,lang});
                if (node.data !== output) node.data = output;
            }
            written++;
        }

        async function run() {
            if (busy || stopped) return;
            busy = true;
            if (!failures.size) {
                panel.classList.remove('tm-collapsed');
                summary.hidden = true;
            }
            retry.hidden = true;
            try {
                while (pending.size && !stopped && !limitReached) {
                    label.textContent = '正在翻译 · 已写入 ' + written + ' 段';
                    const blocks = Array.from(pending).slice(0, 20);
                    blocks.forEach(block => pending.delete(block));
                    const unique = new Map();
                    const jobs = [];
                    await Promise.all(blocks.map(async block => {
                        if (!block.isConnected) return;
                        failures.delete(block);
                        const hint = languageHint(block);
                        const groups = paragraphs(block);
                        const todo = [];
                        jobs.push({block,todo});
                        for (const parts of groups.values()) {
                            if (stopped) return;
                            if (parts.every(({node,value}) => {
                                const old = originals.get(node);
                                return old?.lang === lang && old.output === value;
                            })) continue;
                            const source = parts.map(part => part.source).join(' ');
                            if (await matchesTargetLanguage(source, lang, hint)) {
                                for (const {node,source,value} of parts) {
                                    if (!stopped && node.data === value && source !== value) {
                                        originals.set(node,{source,output:source,lang});
                                        node.data = source;
                                    }
                                }
                                continue;
                            }
                            prepare(parts, unique);
                            todo.push(parts);
                        }
                    }));
                    const batches = [];
                    let batch = [], size = 0;
                    for (const row of unique.values()) {
                        if (batch.length && (batch.length >= 10 || size + row.size > 2500)) {
                            batches.push(batch);
                            batch = [];
                            size = 0;
                        }
                        batch.push(row);
                        size += row.size;
                    }
                    if (batch.length) batches.push(batch);
                    for (let i = 0; i < batches.length && !stopped && !limitReached; i += 2) {
                        await Promise.all(batches.slice(i,i+2).map(send));
                    }
                    for (const {block,todo} of jobs) {
                        if (!todo.length || stopped) continue;
                        const latest = paragraphs(block);
                        for (const parts of todo) apply(block, parts, latest.get(parts[0].node));
                    }
                }
            } finally {
                busy = false;
                if (limitReached && !stopped) {
                    stop();
                    label.textContent = '已达本次翻译上限 · 已写入 ' + written + ' 段';
                } else if (!stopped) {
                    label.textContent = '已写入 ' + written + ' 段' + (dynamic ? ' · 自动翻译中' : '');
                    summary.hidden = !failures.size;
                    panel.classList.toggle('tm-collapsed', failures.size > 0);
                    if (failures.size) {
                        label.textContent += ' · ' + failures.size + ' 处未完成 · ' + lastError;
                        summary.textContent = failures.size + ' 处未完成';
                        summary.setAttribute('aria-expanded', 'false');
                    }
                    retry.hidden = !failures.size;
                    stopButton.hidden = !dynamic && !failures.size;
                }
            }
        }

        let limit = 100;
        chrome.storage.local.get(['dynamicTranslation','pageLimit']).then(settings => {
            if (stopped) return;
            dynamic = settings.dynamicTranslation === true;
            limit = settings.pageLimit || 100;
            if (dynamic) observer.observe(document.body, {subtree:true,childList:true,characterData:true});
            collect(document.body);
            for (const block of Array.from(pending)) {
                const rect = block.getBoundingClientRect();
                if (rect.bottom <= 0 || rect.top >= innerHeight) {
                    pending.delete(block);
                    pending.add(block);
                }
            }
            run();
        });
    }
    function createProgressIndicator() {
        let div = document.getElementById('tm-page-progress');
        if (div) div.remove();
        div = document.createElement('div');
        div.id = 'tm-page-progress';
        div.style.cssText = 'position:fixed;bottom:20px;right:20px;background:#0f172a;color:white;padding:12px 20px;border-radius:8px;z-index:99999;box-shadow:0 10px 25px -5px rgba(0,0,0,0.3);font-family:sans-serif;font-size:14px;border:1px solid #334155;display:flex;max-width:90vw;flex-wrap:wrap;align-items:center;gap:10px;';
        document.body.appendChild(div);
        return div;
    }

})();

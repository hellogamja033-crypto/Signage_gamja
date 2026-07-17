



// 페이지 사이즈 변경
$('#form_search_list_count').change(function () {
    pageSize = parseInt($(this).val());
    loadAdminHierarchy(currentMerchantClass, 1, currentParentUuid);
});


function adminLogOutClick(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (e && e.stopPropagation) e.stopPropagation();
    if (typeof jQuery !== 'undefined') {
        var $h = jQuery('.header .dropdown');
        $h.removeClass('open');
        $h.find('.dropdown-menu').removeClass('show');
        $h.find('[data-bs-toggle="dropdown"]').removeClass('show').attr('aria-expanded', 'false');
    }
    setTimeout(function () { logOutConfirmAndPost(); }, 50);
}

function adminLogoutRedirectFromResponse(result) {
    var nextUrl = "/Auth/Login";
    if (typeof result === 'object' && result !== null && result.redirectUrl)
        nextUrl = result.redirectUrl;
    if (typeof sessionStorage !== 'undefined') {
        try { sessionStorage.setItem('logined', 'False'); } catch (e) { }
    }
    window.location.href = nextUrl;
}

/** 원격 세션 종료(LOGOUT 브로드캐스트) 등 — 확인 없이 로그아웃 POST 후 포털별 로그인으로 이동 */
function adminForcedLogoutPost() {
    $.ajax({
        url: '/Auth/Logout',
        type: 'POST',
        dataType: "json",
        success: function (result) {
            adminLogoutRedirectFromResponse(result);
        },
        error: function () {
            window.location.href = "/Auth/Login";
        }
    });
}

function logOutConfirmAndPost() {
    var runLogout = function () {
        $.ajax({
            url: '/Auth/Logout',
            type: 'POST',
            dataType: "json",
            success: function (result) {
                adminLogoutRedirectFromResponse(result);
            },
            error: function () {
                window.location.href = "/Auth/Login";
            }
        });
    };

    var SwalRef = window.Swal || window.Sweetalert2;
    if (SwalRef && typeof SwalRef.fire === 'function') {
        SwalRef.fire({
            text: '로그아웃 하시겠습니까?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: '예',
            cancelButtonText: '아니오',
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33'
        }).then(function (result) {
            if (result.isConfirmed) runLogout();
        });
        return;
    }
    if (typeof toastConfirm === 'function') {
        toastConfirm('로그아웃 하시겠습니까?', runLogout);
        return;
    }
    if (confirm('로그아웃 하시겠습니까?')) runLogout();
}

/** @deprecated 다른 스크립트 호환용 — 확인 후 로그아웃은 logOutConfirmAndPost 와 동일 */
function logOut(e) {
    adminLogOutClick(e);
}
/**
 * UTC 날짜를 KST 기준으로 변환
 * @param {string|Date} utcDate - UTC 시간 문자열 또는 Date 객체
 * @returns {string} - KST 기준 날짜 'YYYY-MM-DD' 또는 'MM-DD'
 */
function utcToKst(utcDate, format = 'YYYY-MM-DD') {
    const d = new Date(utcDate);

    // 한국시간: UTC + 9
    const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);

    const yyyy = kst.getFullYear();
    const mm = String(kst.getMonth() + 1).padStart(2, '0');
    const dd = String(kst.getDate()).padStart(2, '0');

    if (format === 'MM-DD') {
        return `${mm}-${dd}`;
    }
    return `${yyyy}-${mm}-${dd}`;
}

/**
 * UTC 시간을 KST 기준으로 변환
 * @param {string|Date} utcDate - UTC 시간 문자열 또는 Date 객체
 * @param {string} format - 출력 포맷 ('YYYY-MM-DD HH:mm:ss' or 'MM-DD HH:mm:ss')
 * @returns {string} - KST 기준 날짜 및 시간 문자열
 */
function utcToKstFull(utcDate, format = 'YYYY-MM-DD HH:mm:ss') {
    if (utcDate == null)
        return "";
    const d = new Date(utcDate);

    // 한국 시간: UTC + 9시간
    const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);

    const yyyy = kst.getFullYear();
    const mm = String(kst.getMonth() + 1).padStart(2, '0');
    const dd = String(kst.getDate()).padStart(2, '0');
    const hh = String(kst.getHours()).padStart(2, '0');
    const min = String(kst.getMinutes()).padStart(2, '0');
    const ss = String(kst.getSeconds()).padStart(2, '0');

    if (format === 'MM-DD HH:mm:ss') {
        return `${mm}-${dd} ${hh}:${min}:${ss}`;
    }
    return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
}

function formatDate(ndate) {
    var d = new Date(ndate),
        month = '' + (d.getMonth() + 1),
        day = '' + d.getDate(),
        year = d.getFullYear();

    if (month.length < 2)
        month = '0' + month;
    if (day.length < 2)
        day = '0' + day;

    return [year, month, day].join('-');
}
function formatGetMonth(ndate) {
    var d = new Date(ndate),
        month = '' + (d.getMonth() + 1),
        day = '' + d.getDate(),
        year = d.getFullYear();

    return month;
}
function GetFormattedDate(date) {
    var month = ("0" + (date.getMonth() + 1)).slice(-2);
    var day = ("0" + (date.getDate())).slice(-2);
    var year = date.getFullYear();
    var hour = ("0" + (date.getHours())).slice(-2);
    var min = ("0" + (date.getMinutes())).slice(-2);
    var seg = ("0" + (date.getSeconds())).slice(-2);
    return month + "-" + day + " " + hour + ":" + min + ":" + seg;
}

function GetDateName(today) {
    var day = today.getDay();  // 요일
    var dayName = "월요일";
    switch (day) {
        case 1:
            dayName = "월요일";
            break;
        case 2:
            dayName = "화요일";
            break;
        case 3:
            dayName = "수요일";
            break;
        case 4:
            dayName = "목요일";
            break;
        case 5:
            dayName = "금요일";
            break;
        case 6:
            dayName = "토요일";
            break;
        case 7:
            dayName = "일요일";
            break;
    }
    return dayName;
}

/** IIS 가상 경로 대응 — timerRequests · refreshAdminSidebarMoney 공통 */
function resolveGetTimerDataUrl() {
    return (typeof adminAppUrl === "function")
        ? adminAppUrl("Dashboard/GetTimerData")
        : (function () {
            var r = (window.__adminAppRoot || "").toString().replace(/\/+$/, "");
            return r ? r + "/Dashboard/GetTimerData" : "/Dashboard/GetTimerData";
        })();
}

/** GetTimerData 한 건 응답으로 사이드바 보유머니·롤만 반영(타이머와 동일 규칙) */
function applySidebarMoneyFromTimerData(data) {
    if (typeof data !== "object" || data === null) return;
    if (data.error != null && data.error !== false && data.userMoneySum === undefined) return;

    var megaOrHold = data.totalDreamMoney;
    if (megaOrHold === undefined || megaOrHold === null) megaOrHold = data.TotalDreamMoney;
    if (megaOrHold === undefined || megaOrHold === null) {
        var ab = data.agentBalance;
        if (typeof ab === "number" && !isNaN(ab)) megaOrHold = ab;
        else if (typeof ab === "string") {
            var n = parseFloat(String(ab).replace(/,/g, "").trim());
            if (!isNaN(n)) megaOrHold = n;
        }
    }
    // 로그인 에이전트 본인 잔액: GetTimerData 세션(superagentid) 기준. 슈퍼(level 0)는 사이드바 보유머니를 항상 999999 표시(요청 고정값).
    var $sbal = $("#sidebar_login_balance");
    if ($sbal.length) {
        if (typeof window.adminAgentLevel === "number" && window.adminAgentLevel === 0) {
            $sbal.text(window.viewNumber ? window.viewNumber(999999, true) : "999999");
        } else {
            var holdV = megaOrHold !== undefined && megaOrHold !== null ? megaOrHold : 0;
            $sbal.text(window.viewNumber ? window.viewNumber(holdV, true) : holdV);
        }
    }
    var $srl = $("#sidebar_login_roll");
    if ($srl.length) {
        var rollV = data.agentRollMoney;
        if (rollV === undefined || rollV === null) rollV = data.AgentRollMoney;
        if (rollV === undefined || rollV === null) rollV = 0;
        $srl.text(window.viewNumber ? window.viewNumber(rollV, true) : rollV);
    }
}

/** 충전·환전·콜·롤전환 등 직후 사이드바 잔액 즉시 동기화 */
function refreshAdminSidebarMoney() {
    var req = {};
    var dashTxt = ($("#dash_today").text() || "").trim();
    if (dashTxt) {
        var d = dashTxt.split(" ")[0];
        if (/^\d{4}-\d{2}-\d{2}$/.test(d)) req.selDate = d;
    }
    $.get(resolveGetTimerDataUrl(), req, function (data) {
        if (data == "" || data == null || data == undefined || data == "-1") return;
        if (typeof data === "string") {
            try { data = $.parseJSON(data); } catch (e) { return; }
        }
        applySidebarMoneyFromTimerData(data);
    });
}
window.refreshAdminSidebarMoney = refreshAdminSidebarMoney;

/** GetTimerData 알림 */
var _adminTimerAlarmPrev = null;
/** 마지막 폴링 알림 상태 — 오디오 unlock 후 승인대기 알림 재생용 */
window._lastTimerAlarmState = null;
var _adminDwAlarmNeedsReplay = false;

/** 에이전트 일반 충·환전 알림음 — 하부 신규 요청만(본인 요청은 서버 집계에서 제외) */
var _adminAgentDwAlarm = {
    depositMaxId: 0,
    withdrawMaxId: 0,
    depositCnt: 0,
    withdrawCnt: 0,
    initialized: false
};

var USER_DW_ALARM_PLAY_MS = 30000;
var USER_DW_ALARM_REPEAT_MS = 180000;
var _adminUserDwAlarmPlayGen = 0;
var _adminUserDwAlarm = {
    depositMaxId: 0,
    withdrawMaxId: 0,
    depositCnt: 0,
    withdrawCnt: 0,
    initialized: false,
    lastState: null,
    lastPlayFinishedAt: 0,
    playing: false,
    playPending: false,
    playGen: 0,
    repeatTimer: null,
    stopPlayTimer: null,
    audioEl: null,
    audioPool: []
};

function parseTimerAlarmState(data) {
    var n = function (v) {
        var x = parseInt(v, 10);
        return isNaN(x) ? 0 : x;
    };
    return {
        agentDepositCnt: n(data.agentDepositCnt != null ? data.agentDepositCnt : data.AgentDepositCnt),
        agentWithdrawCnt: n(data.agentWithdrawCnt != null ? data.agentWithdrawCnt : data.AgentWithdrawCnt),
        agentDepositPendingMaxId: n(data.agentDepositPendingMaxId != null ? data.agentDepositPendingMaxId : data.AgentDepositPendingMaxId),
        agentWithdrawPendingMaxId: n(data.agentWithdrawPendingMaxId != null ? data.agentWithdrawPendingMaxId : data.AgentWithdrawPendingMaxId),
        userDepositPendingMaxId: n(data.userDepositPendingMaxId != null ? data.userDepositPendingMaxId : data.UserDepositPendingMaxId),
        userWithdrawPendingMaxId: n(data.userWithdrawPendingMaxId != null ? data.userWithdrawPendingMaxId : data.UserWithdrawPendingMaxId),
        userDepositCnt: n(data.userDepositCnt != null ? data.userDepositCnt : data.UserDepositCnt),
        userWithdrawCnt: n(data.userWithdrawCnt != null ? data.userWithdrawCnt : data.UserWithdrawCnt),
        contactUnreadFlag: n(data.contactUnreadFlag != null ? data.contactUnreadFlag : data.ContactUnreadFlag)
    };
}

/** 본사(level 1) — 유저·파트너 입출금 알림음 대상 */
function isBonsaAdminForUserDwAlarm() {
    return typeof window.adminAgentLevel === "number" && window.adminAgentLevel === 1;
}

function hasBonsaUserDwPending(state) {
    if (!state) return false;
    return state.userDepositPendingMaxId > 0 || state.userWithdrawPendingMaxId > 0
        || state.userDepositCnt > 0 || state.userWithdrawCnt > 0;
}

function hasAgentDwPending(state) {
    if (!state) return false;
    return state.agentDepositPendingMaxId > 0 || state.agentWithdrawPendingMaxId > 0
        || state.agentDepositCnt > 0 || state.agentWithdrawCnt > 0;
}

function hasAnyDwAlarmPending(state) {
    if (!state) return false;
    if (isBonsaAdminForUserDwAlarm() && (hasBonsaUserDwPending(state) || hasAgentDwPending(state))) return true;
    return false;
}

function showAdminAudioUnlockHint() {
    if (audioPermissionGranted || typeof document === "undefined") return;
    var el = document.getElementById("admin-audio-unlock-hint");
    if (!el) {
        el = document.createElement("div");
        el.id = "admin-audio-unlock-hint";
        el.className = "admin-audio-unlock-hint";
        el.setAttribute("role", "status");
        el.addEventListener("click", function (e) {
            if (e && e.stopPropagation) e.stopPropagation();
            handleAdminAudioUserGesture();
        });
        document.body.appendChild(el);
    }
    el.innerHTML = "승인 대기 알림이 있습니다. <strong>여기를 클릭</strong>하거나 화면을 클릭하면 알림음이 재생됩니다.";
    el.style.display = "block";
}

function hideAdminAudioUnlockHint() {
    var el = document.getElementById("admin-audio-unlock-hint");
    if (el) el.style.display = "none";
}

/** 브라우저 unlock 직후·클릭 후: 자동재생이 막혀 있을 때만 1회 재생 */
function replayLastDwAlarms() {
    var s = window._lastTimerAlarmState;
    if (!s || (typeof document !== "undefined" && document.hidden)) return;
    if (!isBonsaAdminForUserDwAlarm()) return;

    var st = _adminUserDwAlarm;
    if (hasBonsaUserDwPending(s)) {
        var uk = pickUserDwAlarmKind(s);
        if (uk && !st.playing && !st.playPending) playUserDwAlarm30Seconds(uk);
    }
    if (hasAgentDwPending(s)) {
        var ak = null;
        if (s.agentWithdrawPendingMaxId > 0 || s.agentWithdrawCnt > 0) ak = "agentWithdraw";
        else if (s.agentDepositPendingMaxId > 0 || s.agentDepositCnt > 0) ak = "agentDeposit";
        if (ak) playTimerAlarmForKind(ak);
    }
}

function markAdminDwAlarmNeedsReplay() {
    _adminDwAlarmNeedsReplay = true;
    if (window._lastTimerAlarmState && hasAnyDwAlarmPending(window._lastTimerAlarmState)) {
        showAdminAudioUnlockHint();
    }
}

function pickUserDwAlarmKind(state) {
    if (!state) return null;
    if (state.userWithdrawPendingMaxId > 0) return "userWithdraw";
    if (state.userDepositPendingMaxId > 0) return "userDeposit";
    return null;
}

function userDwAlarmSoundFile(kind) {
    if (kind === "userDeposit") return "alam_4.mp3";
    if (kind === "userWithdraw") return "alam_1.mp3";
    return null;
}

function stopUserDwAlarmPlayback(opts) {
    opts = opts || {};
    var st = _adminUserDwAlarm;
    if (st.stopPlayTimer) {
        clearTimeout(st.stopPlayTimer);
        st.stopPlayTimer = null;
    }
    if (st.repeatTimer && !opts.keepRepeatTimer) {
        clearTimeout(st.repeatTimer);
        st.repeatTimer = null;
    }
    if (st.audioEl) {
        try {
            st.audioEl.loop = false;
            st.audioEl.pause();
            st.audioEl.currentTime = 0;
        } catch (e) { }
        st.audioEl = null;
    }
    if (st.audioPool && st.audioPool.length) {
        st.audioPool.forEach(function (a) {
            try {
                a.loop = false;
                a.pause();
                a.currentTime = 0;
            } catch (e2) { }
        });
        st.audioPool = [];
    }
    st.playing = false;
    if (!opts.keepPlayPending) st.playPending = false;
}

function scheduleUserDwAlarmRepeat(playGen) {
    var st = _adminUserDwAlarm;
    if (st.repeatTimer) {
        clearTimeout(st.repeatTimer);
        st.repeatTimer = null;
    }
    st.repeatTimer = setTimeout(function () {
        st.repeatTimer = null;
        if (st.playGen !== playGen) return;
        if (st.playing || st.playPending) return;
        if (!isBonsaAdminForUserDwAlarm() || !hasBonsaUserDwPending(st.lastState)) return;
        if (typeof document !== "undefined" && document.hidden) return;
        var kind = pickUserDwAlarmKind(st.lastState);
        if (kind) playUserDwAlarm30Seconds(kind);
    }, USER_DW_ALARM_REPEAT_MS);
}

function beginUserDwAlarmPlayback(playGen, kind) {
    var st = _adminUserDwAlarm;
    if (st.playGen !== playGen) return;

    var file = userDwAlarmSoundFile(kind);
    if (!file) {
        st.playPending = false;
        return;
    }
    var url = resolveAdminSoundUrl(file);
    if (!url) {
        st.playPending = false;
        return;
    }

    stopUserDwAlarmPlayback();
    if (st.playGen !== playGen) return;

    st.playPending = false;
    st.playing = true;

    var audio1 = new Audio(url);
    audio1.loop = true;
    audio1.volume = 1;
    audio1.setAttribute("playsinline", "");
    audio1.setAttribute("webkit-playsinline", "");
    st.audioEl = audio1;
    st.audioPool = [audio1];

    var p = audio1.play();
    if (p && typeof p.then === "function") {
        p.then(function () {
            audioPermissionGranted = true;
        }).catch(function () {
            if (st.playGen !== playGen) return;
            audioPermissionGranted = false;
            stopUserDwAlarmPlayback();
            notifyAdminDwAlarm(kind);
        });
    } else if (p && typeof p.catch === "function") {
        p.catch(function () {
            if (st.playGen !== playGen) return;
            audioPermissionGranted = false;
            stopUserDwAlarmPlayback();
            notifyAdminDwAlarm(kind);
        });
    } else {
        audioPermissionGranted = true;
    }

    st.stopPlayTimer = setTimeout(function () {
        if (st.playGen !== playGen) return;
        st.stopPlayTimer = null;
        stopUserDwAlarmPlayback();
        st.lastPlayFinishedAt = Date.now();
        var s = st.lastState;
        if (hasBonsaUserDwPending(s)) scheduleUserDwAlarmRepeat(playGen);
    }, USER_DW_ALARM_PLAY_MS);
}

function playUserDwAlarm30Seconds(kind, options) {
    options = options || {};
    if (!kind) return;
    if (typeof document !== "undefined" && document.hidden) return;

    var st = _adminUserDwAlarm;
    if ((st.playing || st.playPending) && !options.force) return;

    var playGen = ++_adminUserDwAlarmPlayGen;
    st.playGen = playGen;
    st.playPending = true;

    if (options.force) {
        stopUserDwAlarmPlayback({ keepPlayPending: true });
        st.playGen = playGen;
        st.playPending = true;
    }

    unlockAdminAudio().then(function (ok) {
        if (st.playGen !== playGen) return;
        if (!ok) {
            st.playPending = false;
            markAdminDwAlarmNeedsReplay();
            return;
        }
        beginUserDwAlarmPlayback(playGen, kind);
    });
}

/** 본사(level 1) 유저 입출금: 충전 alam_4 / 환전 alam_1, 30초 재생 → 승인대기 있으면 3분 후 반복 */
function processUserDwAlarmOnPoll(alarmCur) {
    _adminUserDwAlarm.lastState = alarmCur;

    if (!isBonsaAdminForUserDwAlarm() || !hasBonsaUserDwPending(alarmCur)) {
        stopUserDwAlarmPlayback();
        _adminUserDwAlarm.depositMaxId = alarmCur.userDepositPendingMaxId;
        _adminUserDwAlarm.withdrawMaxId = alarmCur.userWithdrawPendingMaxId;
        _adminUserDwAlarm.depositCnt = alarmCur.userDepositCnt;
        _adminUserDwAlarm.withdrawCnt = alarmCur.userWithdrawCnt;
        _adminUserDwAlarm.initialized = true;
        return;
    }

    var st = _adminUserDwAlarm;
    var depMax = alarmCur.userDepositPendingMaxId || 0;
    var wdMax = alarmCur.userWithdrawPendingMaxId || 0;
    var depCnt = alarmCur.userDepositCnt || 0;
    var wdCnt = alarmCur.userWithdrawCnt || 0;
    var kind = null;

    if (wdMax > st.withdrawMaxId || wdCnt > st.withdrawCnt) {
        kind = "userWithdraw";
    } else if (depMax > st.depositMaxId || depCnt > st.depositCnt) {
        kind = "userDeposit";
    } else if (!st.initialized) {
        if (wdMax > 0 || wdCnt > 0) kind = "userWithdraw";
        else if (depMax > 0 || depCnt > 0) kind = "userDeposit";
    }

    if (kind) {
        playUserDwAlarm30Seconds(kind, { force: true });
    }

    st.depositMaxId = Math.max(st.depositMaxId, depMax);
    st.withdrawMaxId = Math.max(st.withdrawMaxId, wdMax);
    st.depositCnt = depCnt;
    st.withdrawCnt = wdCnt;
    st.initialized = true;
}

/** 에이전트 일반 충·환전: 본사만, 하부 신규 승인대기 시 alam_3 */
function processAgentDwAlarmOnPoll(cur) {
    if (!cur || (typeof document !== "undefined" && document.hidden)) return;
    if (!isBonsaAdminForUserDwAlarm()) return;

    var depMax = cur.agentDepositPendingMaxId || 0;
    var wdMax = cur.agentWithdrawPendingMaxId || 0;
    var depCnt = cur.agentDepositCnt || 0;
    var wdCnt = cur.agentWithdrawCnt || 0;
    var st = _adminAgentDwAlarm;
    var kind = null;

    if (wdMax > st.withdrawMaxId || (!st.initialized && wdMax > 0)) {
        kind = "agentWithdraw";
    } else if (depMax > st.depositMaxId || (!st.initialized && depMax > 0)) {
        kind = "agentDeposit";
    } else if (wdMax === 0 && depMax === 0) {
        if (wdCnt > st.withdrawCnt) kind = "agentWithdraw";
        else if (depCnt > st.depositCnt) kind = "agentDeposit";
        else if (!st.initialized && wdCnt > 0) kind = "agentWithdraw";
        else if (!st.initialized && depCnt > 0) kind = "agentDeposit";
    }

    if (kind) playTimerAlarmForKind(kind);

    st.depositMaxId = Math.max(st.depositMaxId, depMax);
    st.withdrawMaxId = Math.max(st.withdrawMaxId, wdMax);
    st.depositCnt = depCnt;
    st.withdrawCnt = wdCnt;
    st.initialized = true;
}

/** 문의 등 단발 알림(유저·에이전트 입출금은 전용 처리) */
function pickTimerAlarmSoundKind(cur, prev) {
    if (!prev) return null;
    if (typeof document !== "undefined" && document.hidden) return null;
    if (cur.contactUnreadFlag > prev.contactUnreadFlag) return "contact";
    return null;
}

function playTimerAlarmForKind(kind) {
    if (!kind) return;
    var file = null;
    if (kind === "agentDeposit" || kind === "agentWithdraw") file = "alam_3.mp3";
    else if (kind === "contact") file = "alam_2.mp3";
    if (!file) return;
    unlockAdminAudio().then(function (ok) {
        if (ok) playAudio(file);
        else markAdminDwAlarmNeedsReplay();
    });
}

function timerRequests() {

    var isRtl = $('html').attr('data-textdirection') === 'rtl';

    var getTimerDataUrl = resolveGetTimerDataUrl();

    var req = {};
    var dashTxt = ($("#dash_today").text() || "").trim();
    if (dashTxt) {
        var d = dashTxt.split(" ")[0];
        if (/^\d{4}-\d{2}-\d{2}$/.test(d)) req.selDate = d;
    }
    $.get(getTimerDataUrl, req, function (data) {
        if (data == "" || data == null || data == undefined || data == "-1") {
            var t = new Date();
            var today = t.toISOString();
            console.log(today + " ________ OFF");
            return;
        }

        if (typeof data === "string") {
            try {
                data = $.parseJSON(data);
            } catch (e) {
                return;
            }
        }
        if (typeof data !== "object" || data === null) {
            return;
        }
        // GetTimerData 실패 시 { error: "..." } 만 오는 경우에만 중단 (data.error 만 있으면 truthy로 전체 카드가 0으로 멈추던 문제 방지)
        if (data.error != null && data.error !== false && data.userMoneySum === undefined) {
            return;
        }
        $("#agentBalance").text(data.agentBalance);
        $("#agentRollmoney").text(data.agentRollMoney);
        $("#userAlMoney").text(data.userMoneySum);
        $("#userRollMoney").text(data.userRollMoneySum);

        $("#badage_UserDepositCnt").text(data.userDepositCnt);
        $("#badage_UserWithDrawCnt").text(data.userWithdrawCnt);
        $("#nav_despositReq_num").text(data.userDepositCnt);
        $("#nav_withdrawReq_num").text(data.userWithdrawCnt);

        $("#badage_AgentDepositDrawCnt").text(data.agentDepositCnt);
        $("#badage_AgentWithDrawCnt").text(data.agentWithdrawCnt);
        $("#nav_agentdespositReq_num").text(data.agentDepositCnt);
        $("#nav_agentwithdrawReq_num").text(data.agentWithdrawCnt);

        $("#nav_customer_num").text(data.userNoticeCnt);
        $("#badage_customerCnt").text(data.userNoticeCnt);

        $("#badage_UserOnlineCnt").text(data.userOnlineCnt);

        
        $("#nav_UserNoticeCnt").text(data.userNoticeCnt);
        $("#badage_UserNoticeCnt").text(data.userNoticeCnt);

        $("#rollMoneyChangeReqCnt").text(data.rollMoneyChangeReqCnt);
        $("#nav_rollMoneyChangeReqCnt_num").text(data.rollMoneyChangeReqCnt);

        $("#nav_onlinePlayer_num").text(data.userOnlineCnt);

        if (data.agentDepositCnt == 0)
            $("#nav_agentdespositReq_num_mobile").removeClass("bg-danger").addClass("bg-warning");
        else
            $("#nav_agentdespositReq_num_mobile").removeClass("bg-warning").addClass("bg-danger");

        if (data.agentRollMoneyChangeReqCnt == 0) {
            $("#agentRollMoneyChangeReqCnt").hide();
            $("#nav_agentRollMoneyChangeReqCnt_num").hide();
        }
        else {
            $("#agentRollMoneyChangeReqCnt").show();
            $("#nav_agentRollMoneyChangeReqCnt_num").show();
        }

        if (data.userOnlineCnt == 0) {
            $("#nav_onlinePlayer_num").hide();
            $("#nav_onlinePlayer_num_mobile").removeClass("bg-danger").addClass("bg-warning");
        }
        else {
            $("#nav_onlinePlayer_num").show();
            $("#nav_onlinePlayer_num_mobile").removeClass("bg-warning").addClass("bg-danger");
        }

        if (data.rollMoneyChangeReqCnt == 0) {
            $("#rollMoneyChangeReqCnt").hide();
            $("#nav_rollMoneyChangeReqCnt_num").hide();
        }
        else {
            $("#rollMoneyChangeReqCnt").show();
            $("#nav_rollMoneyChangeReqCnt_num").show();
        }

        // 대시보드 상단 버튼 배지 (0이면 숨김, Bootstrap d-none — !important 대응)
        function setDashboardBadge(id, val) {
            var $el = $("#" + id);
            if (!$el.length) return;
            var n = typeof val === "number" && !isNaN(val) ? val : parseInt(String(val != null ? val : "").replace(/,/g, "").trim(), 10);
            if (isNaN(n) || n <= 0) {
                $el.text("").addClass("d-none");
            } else {
                $el.text(n).removeClass("d-none");
            }
        }
        // 상단 버튼 배지: 회원 dw_users 충전·환전 승인대기(allow_status=0)
        var pendDep = data.userDepositCnt;
        if (pendDep === undefined || pendDep === null) pendDep = data.UserDepositCnt;
        var pendWd = data.userWithdrawCnt;
        if (pendWd === undefined || pendWd === null) pendWd = data.UserWithdrawCnt;
        setDashboardBadge("dashboard_pending_deposit_count", pendDep);
        setDashboardBadge("dashboard_pending_withdraw_count", pendWd);
        var pendAgentDep = data.agentDepositCnt;
        if (pendAgentDep === undefined || pendAgentDep === null) pendAgentDep = data.AgentDepositCnt;
        var pendAgentWd = data.agentWithdrawCnt;
        if (pendAgentWd === undefined || pendAgentWd === null) pendAgentWd = data.AgentWithdrawCnt;
        setDashboardBadge("dashboard_pending_agent_deposit_count", pendAgentDep);
        setDashboardBadge("dashboard_pending_agent_withdraw_count", pendAgentWd);
        // 고객문의: qna 테이블 문의중(QUESTION) — /cs/qna_list
        var qnaPend = data.qnaQuestionCnt;
        if (qnaPend === undefined || qnaPend === null) qnaPend = data.QnaQuestionCnt;
        setDashboardBadge("dashboard_qna_count", qnaPend);
        // 쿠폰사용요청/정산요청/고액 관련은 아직 별도 집계가 없어 0 처리 (향후 확장 가능)
        setDashboardBadge("dashboard_coupon_use_count", 0);
        setDashboardBadge("dashboard_invoice_count", 0);
        setDashboardBadge("dashboard_bet_alarm_unread", 0);
        setDashboardBadge("dashboard_result_alarm_unread", 0);

        // 대시보드 카드 숫자 갱신 (전역 viewNumber 포맷 사용)
        function setDashboardCard(id, val) {
            var $el = $("#" + id);
            if (!$el.length) return;
            // 서버에서 "1,234,567" 같은 문자열로 온 경우를 위해 숫자로 변환
            if (typeof val === "string") {
                var cleaned = val.replace(/,/g, "").trim();
                var num = parseFloat(cleaned);
                if (!isNaN(num)) {
                    val = num;
                } else {
                    val = 0;
                }
            }
            $el.text(window.viewNumber ? window.viewNumber(val || 0, true) : (val || 0));
        }
        function setDeltaCell(id, val) {
            var $el = $("#" + id);
            if (!$el.length) return;
            var n = Number(val || 0);
            if (!isFinite(n)) n = 0;
            var absn = Math.abs(n);
            var numTxt = window.viewNumber ? window.viewNumber(absn, true) : absn;
            var txt = (n > 0 ? "+" : (n < 0 ? "-" : "")) + numTxt;
            $el.text(txt);
            $el.removeClass("text-danger text-success text-muted fw-bold");
            if (n > 0) $el.addClass("text-success fw-bold");
            else if (n < 0) $el.addClass("text-danger fw-bold");
            else $el.addClass("text-muted");
        }
        // 회원 관련 (전체/오늘가입 카드는 레이아웃에서 숨김 — 갱신 생략)
        setDashboardCard("dashboard_member_current_count", data.userOnlineCnt);
        // 머니/롤머니(유저 합)/게임중머니
        setDashboardCard("dashboard_money_total_money", data.userMoneySum);
        setDashboardCard("dashboard_money_total_point", data.userRollMoneySum);
        setDashboardCard("dashboard_money_total_game_money", data.totalGameMoney);
        // 오늘 충전/환전/손익
        setDashboardCard("dashboard_money_deposit_amount", data.todayDepositAmount);
        setDashboardCard("dashboard_money_withdrawal_amount", data.todayWithdrawAmount);
        setDashboardCard("dashboard_money_diff_amount", data.todayDiffAmount);
        // 에이전트 오늘 충전/환전
        //setDashboardCard("dashboard_agent_deposit_amount", data.agentTodayDepositAmount);
        //setDashboardCard("dashboard_agent_withdrawal_amount", data.agentTodayWithdrawAmount);
        // 보유머니(하위 에이전트만 카드 존재) — totalDreamMoney · agentBalance 폴백
        var megaOrHold = data.totalDreamMoney;
        if (megaOrHold === undefined || megaOrHold === null) megaOrHold = data.TotalDreamMoney;
        if (megaOrHold === undefined || megaOrHold === null) {
            var ab = data.agentBalance;
            if (typeof ab === "string") {
                var n = parseFloat(String(ab).replace(/,/g, "").trim());
                if (!isNaN(n)) megaOrHold = n;
            }
        }
        setDashboardCard("dashboard_egg_honor_transfer", megaOrHold !== undefined && megaOrHold !== null ? megaOrHold : 0);
        // 슈퍼: 외부 솔루션 잔액(MegaNode / HiveStar / Miracle) — null 이면 "—"
        // dashboard_super_live_* 와 sidebar_super_live_* 는 동일 금액(사이드바는 슈퍼 레이아웃에만 존재)
        function setDashboardLiveProvider(id, val) {
            var dash = $("#" + id);
            var $targets = dash;
            if (id && id.indexOf("dashboard_super_live_") === 0) {
                var sid = id.replace("dashboard_super_live_", "sidebar_super_live_");
                var sb = $("#" + sid);
                if (sb.length) $targets = dash.add(sb);
            }
            if (!$targets.length) return;
            if (val === undefined || val === null) {
                $targets.text("—");
                return;
            }
            var txt = window.viewNumber ? window.viewNumber(val, true) : val;
            $targets.text(txt);
        }
        var lm = data.liveMegaProviderBalance;
        if (lm === undefined || lm === null) lm = data.LiveMegaProviderBalance;
        var lh = data.liveHiveProviderBalance;
        if (lh === undefined || lh === null) lh = data.LiveHiveProviderBalance;
        var lr = data.liveMiracleProviderBalance;
        if (lr === undefined || lr === null) lr = data.LiveMiracleProviderBalance;
        var lsc = data.liveSlotCityProviderBalance;
        if (lsc === undefined || lsc === null) lsc = data.LiveSlotCityProviderBalance;
        setDashboardLiveProvider("dashboard_super_live_mega", lm);
        setDashboardLiveProvider("dashboard_super_live_hive", lh);
        setDashboardLiveProvider("dashboard_super_live_miracle", lr);
        setDashboardLiveProvider("dashboard_super_live_slotcity", lsc);
        /* 대시보드 «당일 알 증감» 비활성화 시(DASH_SUPER_DAILY_BALANCE_ENABLED === false) 셀 갱신 생략 — GetTimerData는 그대로 */
        if (window.DASH_SUPER_DAILY_BALANCE_ENABLED !== false) {
            var dms = data.dailyMegaStartBalance; if (dms === undefined || dms === null) dms = data.DailyMegaStartBalance;
            var dmc = data.dailyMegaConsumed; if (dmc === undefined || dmc === null) dmc = data.DailyMegaConsumed;
            var dme = data.dailyMegaEndBalance; if (dme === undefined || dme === null) dme = data.DailyMegaEndBalance;
            var dhs = data.dailyHiveStartBalance; if (dhs === undefined || dhs === null) dhs = data.DailyHiveStartBalance;
            var dhc = data.dailyHiveConsumed; if (dhc === undefined || dhc === null) dhc = data.DailyHiveConsumed;
            var dhe = data.dailyHiveEndBalance; if (dhe === undefined || dhe === null) dhe = data.DailyHiveEndBalance;
            var drs = data.dailyMiracleStartBalance; if (drs === undefined || drs === null) drs = data.DailyMiracleStartBalance;
            var drc = data.dailyMiracleConsumed; if (drc === undefined || drc === null) drc = data.DailyMiracleConsumed;
            var dre = data.dailyMiracleEndBalance; if (dre === undefined || dre === null) dre = data.DailyMiracleEndBalance;
            setDashboardCard("dashboard_super_daily_mega_start", dms || 0);
            setDashboardCard("dashboard_super_daily_mega_end", dme || 0);
            setDashboardCard("dashboard_super_daily_hive_start", dhs || 0);
            setDashboardCard("dashboard_super_daily_hive_end", dhe || 0);
            setDashboardCard("dashboard_super_daily_miracle_start", drs || 0);
            setDashboardCard("dashboard_super_daily_miracle_end", dre || 0);
            // 증감은 당일 시작 대비 현재(순증/순감)으로 표시.
            setDeltaCell("dashboard_super_daily_mega_delta", (dme || 0) - (dms || 0));
            setDeltaCell("dashboard_super_daily_hive_delta", (dhe || 0) - (dhs || 0));
            setDeltaCell("dashboard_super_daily_miracle_delta", (dre || 0) - (drs || 0));
        }
        applySidebarMoneyFromTimerData(data);
        if (data.userDepositCnt == 0) {
            $("#badage_UserDepositCnt").hide();
            $("#nav_despositReq_num").hide();
            $("#nav_despositReq_num_mobile").removeClass("bg-danger").addClass("bg-warning");
        }
        else {
            $("#badage_UserDepositCnt").show();
            $("#nav_despositReq_num").show();
            $("#nav_despositReq_num_mobile").removeClass("bg-warning").addClass("bg-danger");
        }

        if (data.userWithdrawCnt == 0) {
            $("#badage_UserWithDrawCnt").hide();
            $("#nav_withdrawReq_num").css('display', 'none');
            $("#nav_withdrawReq_num_mobile").removeClass("bg-danger").addClass("bg-warning");
        }
        else {
            $("#badage_UserWithDrawCnt").show();
            $("#nav_withdrawReq_num").css('display', 'block');
            $("#nav_withdrawReq_num_mobile").removeClass("bg-warning").addClass("bg-danger");
        }

        if (data.agentDepositCnt == 0) {
            $("#badage_AgentDepositDrawCnt").hide();
            $("#nav_agentdespositReq_num").hide();
            $("#nav_agentdespositReq_num_mobile").removeClass("bg-danger").addClass("bg-warning");
        }
        else {
            $("#badage_AgentDepositDrawCnt").show();
            $("#nav_agentdespositReq_num").show();
            $("#nav_agentdespositReq_num_mobile").removeClass("bg-warning").addClass("bg-danger");
        }

        if (data.agentWithdrawCnt == 0) {
            $("#badage_AgentWithDrawCnt").hide();
            $("#nav_agentwithdrawReq_num").hide();
            $("#nav_agentwithdrawReq_num_mobile").removeClass("bg-danger").addClass("bg-warning");
        }
        else {
            $("#badage_AgentWithDrawCnt").show();
            $("#nav_agentwithdrawReq_num").show();
            $("#nav_agentwithdrawReq_num_mobile").removeClass("bg-warning").addClass("bg-danger");
        }

        if (data.userNoticeCnt == 0) {
            $("#badage_UserNoticeCnt").hide();
            $("#nav_UserNoticeCnt").hide();
        }
        else {
            $("#badage_UserNoticeCnt").show();
            $("#nav_UserNoticeCnt").show();
        }

        if (data.agentNoticeCnt == 0) {
            $("#nav_customer_num").hide();
            $("#badage_customerCnt").hide();
            $("#nav_customer_num_mobile").removeClass("bg-danger").addClass("bg-warning");
        }
        else {
            $("#nav_customer_num").show();
            $("#badage_customerCnt").show();
            $("#nav_customer_num_mobile").removeClass("bg-warning").addClass("bg-danger");
        }
        var alarmCur = parseTimerAlarmState(data);
        window._lastTimerAlarmState = alarmCur;
        processUserDwAlarmOnPoll(alarmCur);
        processAgentDwAlarmOnPoll(alarmCur);
        var alarmKind = pickTimerAlarmSoundKind(alarmCur, _adminTimerAlarmPrev);
        if (alarmKind) playTimerAlarmForKind(alarmKind);
        _adminTimerAlarmPrev = alarmCur;

        if (hasAnyDwAlarmPending(alarmCur) && !audioPermissionGranted) {
            showAdminAudioUnlockHint();
        } else if (audioPermissionGranted) {
            hideAdminAudioUnlockHint();
        }

        tryPrimeDwAlarmAfterLogin(alarmCur);
    });
}

/** 로그인 버튼에서 prime 한 경우: 대시보드 첫 폴링 후 unlock 되면 즉시 알림 재생 */
function tryPrimeDwAlarmAfterLogin(state) {
    var flagged = false;
    try { flagged = sessionStorage.getItem("adminDwAlarmPlayOnLoad") === "1"; } catch (e) { }
    if (!flagged) return;
    unlockAdminAudio().then(function (ok) {
        try { sessionStorage.removeItem("adminDwAlarmPlayOnLoad"); } catch (e2) { }
        if (!ok || !state) return;
        _adminUserDwAlarm.initialized = false;
        _adminAgentDwAlarm.initialized = false;
        processUserDwAlarmOnPoll(state);
        processAgentDwAlarmOnPoll(state);
        hideAdminAudioUnlockHint();
        _adminDwAlarmNeedsReplay = false;
    });
}

var audioPermissionGranted = false;
var _adminAudioUnlockEl = null;
var _adminAudioPlayTimeout = null;

/** 앱 루트 기준 사운드 URL (상대 ../assets 경로 깨짐 방지) */
function resolveAdminSoundUrl(fileOrPath) {
    if (!fileOrPath) return "";
    var s = String(fileOrPath);
    if (/^https?:\/\//i.test(s)) return s;
    var name = s.replace(/^.*[/\\]/, "");
    var root = (window.__adminAppRoot || "").toString().replace(/\/+$/, "");
    return (root ? root + "/" : "/") + "assets/sound/" + name;
}

/** 로그인 버튼 등 사용자 클릭 시 호출 — iOS는 이 제스처로 알림 권한·오디오 unlock 시도 */
function requestAdminNotifyPermission() {
    if (!window.Notification || typeof Notification.requestPermission !== "function") return;
    try {
        if (Notification.permission === "default") {
            Notification.requestPermission();
        }
    } catch (e) { }
}

function notifyAdminDwAlarm(kind) {
    if (!window.Notification || Notification.permission !== "granted") return;
    try {
        var title = kind === "userDeposit" ? "유저 충전 요청" : "유저 환전 요청";
        new Notification(title, {
            body: "승인 대기 중입니다.",
            tag: "admin-dw-" + (kind || "pending"),
            renotify: true
        });
    } catch (e) { }
}

/** 브라우저 자동재생 정책: 성공 시 이후 play 허용. 실패해도 play는 계속 시도 */
function unlockAdminAudio() {
    if (audioPermissionGranted) return Promise.resolve(true);
    if (!_adminAudioUnlockEl) {
        _adminAudioUnlockEl = new Audio(resolveAdminSoundUrl("alam_1.mp3"));
        _adminAudioUnlockEl.preload = "auto";
        _adminAudioUnlockEl.setAttribute("playsinline", "");
        _adminAudioUnlockEl.setAttribute("webkit-playsinline", "");
    }
    var el = _adminAudioUnlockEl;
    var prevVol = el.volume;
    el.volume = 0.01;
    var p = el.play();
    if (!p || typeof p.then !== "function") {
        audioPermissionGranted = true;
        try { el.pause(); el.currentTime = 0; } catch (e) { }
        el.volume = prevVol;
        return Promise.resolve(true);
    }
    return p.then(function () {
        audioPermissionGranted = true;
        try { el.pause(); el.currentTime = 0; } catch (e) { }
        el.volume = prevVol;
        return true;
    }).catch(function () {
        audioPermissionGranted = false;
        return false;
    });
}

var _adminAudioUnlockLastGestureAt = 0;
var ADMIN_AUDIO_UNLOCK_DEBOUNCE_MS = 500;
var _adminAudioUnlockInFlight = false;

/** 클릭·터치 1회 = unlock 1회. 승인대기가 있어도 매 클릭마다 알림 재시작하지 않음 */
function handleAdminAudioUserGesture() {
    if (audioPermissionGranted && !_adminDwAlarmNeedsReplay) return;

    var now = Date.now();
    if (now - _adminAudioUnlockLastGestureAt < ADMIN_AUDIO_UNLOCK_DEBOUNCE_MS) return;
    _adminAudioUnlockLastGestureAt = now;
    if (_adminAudioUnlockInFlight) return;

    _adminAudioUnlockInFlight = true;
    unlockAdminAudio().then(function (ok) {
        _adminAudioUnlockInFlight = false;
        if (!ok) return;
        requestAdminNotifyPermission();
        hideAdminAudioUnlockHint();
        if (_adminDwAlarmNeedsReplay) {
            replayLastDwAlarms();
            _adminDwAlarmNeedsReplay = false;
        }
    }).catch(function () {
        _adminAudioUnlockInFlight = false;
    });
}

function bindAdminAudioUnlock() {
    if (window._adminAudioUnlockBound) return;
    window._adminAudioUnlockBound = true;
    var onGesture = function () {
        handleAdminAudioUserGesture(false);
    };
    document.addEventListener("pointerdown", onGesture, { capture: true, passive: true });
    document.addEventListener("keydown", onGesture, { capture: true, passive: true });
}

function attemptAdminAudioAutoUnlock() {
    if (audioPermissionGranted) return;
    if (_adminAudioUnlockInFlight) return;
    _adminAudioUnlockInFlight = true;
    unlockAdminAudio().then(function (ok) {
        _adminAudioUnlockInFlight = false;
        if (!ok) return;
        hideAdminAudioUnlockHint();
        if (_adminDwAlarmNeedsReplay) {
            replayLastDwAlarms();
            _adminDwAlarmNeedsReplay = false;
        }
    }).catch(function () {
        _adminAudioUnlockInFlight = false;
    });
}

bindAdminAudioUnlock();
window.unlockAdminAudio = unlockAdminAudio;
window.requestAdminNotifyPermission = requestAdminNotifyPermission;
window.primeAdminAudioFromLogin = function () {
    unlockAdminAudio().then(function (ok) {
        if (ok) requestAdminNotifyPermission();
    });
    try { sessionStorage.setItem("adminDwAlarmPlayOnLoad", "1"); } catch (e) { }
};

(function initAdminAudioAutoUnlock() {
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", attemptAdminAudioAutoUnlock);
    } else {
        attemptAdminAudioAutoUnlock();
    }
    window.addEventListener("pageshow", attemptAdminAudioAutoUnlock);
    window.addEventListener("focus", attemptAdminAudioAutoUnlock);
})();

function playAudio(audioPath) {
    var url = resolveAdminSoundUrl(audioPath);
    if (!url) return;

    var run = function () {
        var audio1 = new Audio(url);
        audio1.loop = false;
        audio1.volume = 1;
        audio1.setAttribute("playsinline", "");
        audio1.setAttribute("webkit-playsinline", "");
        var p = audio1.play();
        if (p && typeof p.then === "function") {
            p.then(function () {
                audioPermissionGranted = true;
                hideAdminAudioUnlockHint();
            }).catch(function () {
                audioPermissionGranted = false;
                markAdminDwAlarmNeedsReplay();
            });
        } else if (p && typeof p.catch === "function") {
            p.catch(function () {
                audioPermissionGranted = false;
                markAdminDwAlarmNeedsReplay();
            });
        } else {
            audioPermissionGranted = true;
            hideAdminAudioUnlockHint();
        }
        clearTimeout(_adminAudioPlayTimeout);
        _adminAudioPlayTimeout = setTimeout(function () {
            try { audio1.pause(); } catch (e) { }
        }, 30000);
    };

    if (audioPermissionGranted) {
        run();
        return;
    }
    unlockAdminAudio().then(function (ok) {
        if (ok) run();
        else markAdminDwAlarmNeedsReplay();
    });
}




function getBadageImg(idx) {
    var imgName = "";

    if (idx < 10)
        imgName += "0" + idx;
    else
        imgName = idx;

    var badageUrl = "/assets/img/levelGif/rank_" + imgName + ".gif";

    return badageUrl;
}
function getCategoryIdx(categoryName) {

    for (var i = 0; i < categoryNameList.length; i++) {
        if (categoryNameList[i] == categoryName) {
            return i;
            break;
        }
    }

    return 0;
}


function GetGameStyle(provider_id) {
    var gStyle = "라이브"
    if (provider_id == "1")
        gStyle = "슬롯"
    else if (provider_id == "pragmatic_casino")
        gStyle = "라이브"
    else if (provider_id == "2")
        gStyle = "슬롯"
    else if (provider_id == "3")
        gStyle = "슬롯"
    else if (provider_id == "4")
        gStyle = "슬롯"
    else if (provider_id == "5")
        gStyle = "슬롯"
    else if (provider_id == "6")
        gStyle = "라이브"
    else if (provider_id == "7")
        gStyle = "슬롯"
    else if (provider_id == "9")
        gStyle = "슬롯"
    else if (provider_id == "10")
        gStyle = "라이브"
    else if (provider_id == "11")
        gStyle = "라이브"
    else if (provider_id == "12")
        gStyle = "라이브"
    else if (provider_id == "13")
        gStyle = "라이브"
    else if (provider_id == "14")
        gStyle = "슬롯"
    else {
        gStyle = "라이브"
    }
    return gStyle;
}

function GetGameKrName(provider_id) {
    var krName = "";
    if (provider_id == "1")
        krName = "플라그마틱 슬롯";
    else if (provider_id == "1")
        krName = "플라그마틱 카지노";
    else if (provider_id == "2")
        krName = "CQ9 슬롯";
    else if (provider_id == "3")
        krName = "PG소프트 슬롯";
    else if (provider_id == "4")
        krName = "부운고 슬롯";
    else if (provider_id == "5")
        krName = "플레이엔고 슬롯";
    else if (provider_id == "6")
        krName = "에볼루션 카지노";
    else if (provider_id == "7")
        krName = "하바네로 슬롯";
    else if (provider_id == "9")
        krName = "질리 슬롯";
    else if (provider_id == "10")
        krName = "드림게이밍 카지노";
    else if (provider_id == "11")
        krName = "PLAYACE 카지노";
    else if (provider_id == "12")
        krName = "에볼루션(H) 카지노";
    else if (provider_id == "13")
        krName = "마이크로 게이밍 카지노";
    else if (provider_id == "14")
        krName = "EGT 슬롯";
    else {
        krName = "";
    }
    return krName;
}

/** 베팅/롤링 등 — 합계란 괄호( ) «당첨 후 잔액» 안내 */
function openResultInfo() {
    var html = "<p class=\"text-start mb-0\">당첨 후 잔액 <strong>합계</strong>에 표시되는 <strong>괄호( ) 안 금액</strong>은 무승부(타이) 등으로 본 베팅금이 회원에게 환급된 합계를 뜻하는 경우가 있습니다.</p>" +
        "<p class=\"text-start mt-2 mb-0 text-muted small\">게임·공급사·결과 유형에 따라 표기가 다를 수 있습니다.</p>";
    var SwalRef = window.Swal || window.Sweetalert2;
    if (SwalRef && typeof SwalRef.fire === "function") {
        SwalRef.fire({ title: "당첨 후 잔액 설명", html: html, icon: "info", confirmButtonText: "확인" });
    } else {
        alert("당첨 후 잔액 합계의 괄호( ) 안 금액은 무승부(타이) 등으로 본 베팅금이 환급된 합계를 뜻하는 경우가 있습니다.");
    }
}

/** 사이드바 «머니요청» — 일반 에이전트 충·환전 (force_type=0, 상위 승인) */
(function initAgentMoneyRequestModal() {
    function agentMoneyReqUrl(path) {
        return (typeof adminAppUrl === "function")
            ? adminAppUrl(path)
            : ((window.__adminAppRoot || "").toString().replace(/\/+$/, "") + "/" + path.replace(/^\//, ""));
    }
    function syncAgentMoneyBalanceHint() {
        var $hint = $("#agent_money_req_balance_hint");
        if (!$hint.length) return;
        var txt = ($("#sidebar_login_balance").text() || "").trim();
        $hint.text(txt || "—");
    }
    function ensureAgentMoneyModalInBody() {
        var el = document.getElementById("modalAgentMoneyRequest");
        if (el && el.parentNode && el.parentNode !== document.body) {
            document.body.appendChild(el);
        }
        return el;
    }
    function forceAgentMoneyModalVisible(el) {
        if (!el) return;
        el.style.opacity = "1";
        el.style.display = "block";
        el.classList.add("show");
        el.setAttribute("aria-hidden", "false");
    }
    function openAgentMoneyModal() {
        syncAgentMoneyBalanceHint();
        $("#agent_money_req_amount").val(0);
        $("#agent_money_req_deposit").prop("checked", true);
        var el = ensureAgentMoneyModalInBody();
        if (!el) return;
        if (typeof bootstrap !== "undefined" && bootstrap.Modal) {
            var inst = bootstrap.Modal.getOrCreateInstance(el, { backdrop: true, keyboard: true, focus: true });
            var onShown = function () {
                forceAgentMoneyModalVisible(el);
            };
            el.addEventListener("shown.bs.modal", onShown, { once: true });
            inst.show();
            setTimeout(function () { forceAgentMoneyModalVisible(el); }, 50);
        } else if (typeof $ !== "undefined" && $.fn.modal) {
            $(el).modal("show");
            forceAgentMoneyModalVisible(el);
        } else {
            forceAgentMoneyModalVisible(el);
            var backdrop = document.getElementById("agentMoneyModalBackdrop");
            if (!backdrop) {
                backdrop = document.createElement("div");
                backdrop.id = "agentMoneyModalBackdrop";
                backdrop.className = "modal-backdrop fade show";
                backdrop.style.opacity = "0.5";
                document.body.appendChild(backdrop);
            }
            document.body.classList.add("modal-open");
        }
    }
    /** MVC int 액션 결과는 본문이 "0" 문자열인 경우가 많음 — === 0 이면 성공을 실패로 오인 */
    function parseAgentReqDepositCode(d) {
        if (d == null || d === "") return -1;
        if (typeof d === "number" && !isNaN(d)) return d === 0 ? 0 : (d | 0);
        if (typeof d === "object" && d !== null && d.code != null) {
            var oc = parseInt(d.code, 10);
            return isNaN(oc) ? -1 : oc;
        }
        var s = String(d).replace(/^\uFEFF/, "").trim();
        if (/^0$/.test(s)) return 0;
        var n = parseInt(s, 10);
        return isNaN(n) ? -1 : n;
    }
    window.parseAgentReqDepositCode = parseAgentReqDepositCode;
    function agentReqDepositErrorText(code, reqType) {
        var msgReq = reqType === "deposit" ? "충전" : "환전";
        if (code === 3) return "이미 처리 대기 중인 " + msgReq + " 요청이 있습니다.";
        if (code === 2 && reqType === "withdraw") return "보유머니가 부족하거나 요청이 올바르지 않습니다.";
        if (code === 2) return msgReq + " 요청 정보가 올바르지 않습니다. 다시 로그인 후 시도해 주세요.";
        return msgReq + " 요청에 실패 하였습니다.";
    }
    function submitAgentMoneyRequest() {
        var loginId = (window.adminAgentLoginId || "").toString().trim();
        if (!loginId) {
            if (typeof Swal !== "undefined") Swal.fire({ icon: "warning", title: "로그인 정보 없음", text: "다시 로그인해 주세요." });
            return;
        }
        var reqType = $("input[name=agent_money_req_type]:checked").val() || "deposit";
        var amt = parseInt(String($("#agent_money_req_amount").val() || "").replace(/,/g, ""), 10);
        if (isNaN(amt) || amt <= 0) {
            if (typeof Swal !== "undefined") Swal.fire({ icon: "warning", title: "금액 확인", text: "0보다 큰 금액을 입력해 주세요." });
            return;
        }
        var msgReq = reqType === "deposit" ? "충전" : "환전";
        var doPost = function () {
            var $submit = $("#btn_agent_money_req_submit");
            $submit.prop("disabled", true);
            $.ajax({
                type: "POST",
                url: agentMoneyReqUrl("Agent/ReqDeposit"),
                dataType: "text",
                data: { name: loginId, addmoney: String(amt), reqType: reqType }
            }).done(function (d) {
                var code = parseAgentReqDepositCode(d);
                if (code === 0) {
                    if (typeof Swal !== "undefined") {
                        Swal.fire({ icon: "success", title: msgReq + " 요청 완료", text: "상위 에이전트 승인 후 반영됩니다.", timer: 2000, showConfirmButton: false });
                    }
                    var el = document.getElementById("modalAgentMoneyRequest");
                    if (el && typeof bootstrap !== "undefined" && bootstrap.Modal) {
                        var inst = bootstrap.Modal.getInstance(el);
                        if (inst) inst.hide();
                    }
                    if (typeof timerRequests === "function") timerRequests();
                    if (typeof refreshAdminSidebarMoney === "function") refreshAdminSidebarMoney();
                    return;
                }
                var errText = agentReqDepositErrorText(code, reqType);
                if (typeof Swal !== "undefined") Swal.fire({ icon: "error", title: msgReq + " 요청 실패", text: errText });
                else alert(errText);
            }).fail(function () {
                if (typeof Swal !== "undefined") Swal.fire({ icon: "error", title: "통신 오류", text: "요청을 보낼 수 없습니다." });
                else alert("통신 오류");
            }).always(function () {
                $submit.prop("disabled", false);
            });
        };
        if (typeof Swal !== "undefined" && Swal.fire) {
            Swal.fire({
                title: msgReq + " 요청",
                html: "<p class=\"mb-0\">" + Number(amt).toLocaleString() + "원을 <strong>" + msgReq + " 요청</strong>합니다.<br><span class=\"small text-muted\">상위 승인 후 반영됩니다.</span></p>",
                icon: "question",
                showCancelButton: true,
                confirmButtonText: "요청",
                cancelButtonText: "취소"
            }).then(function (r) {
                if (r.isConfirmed) doPost();
            });
            return;
        }
        if (confirm(Number(amt).toLocaleString() + "원 " + msgReq + " 요청하시겠습니까?")) doPost();
    }
    $(function () {
        if (window.__agentMoneyRequestModalBound) return;
        window.__agentMoneyRequestModalBound = true;
        ensureAgentMoneyModalInBody();
        $(document)
            .off("click.agentMoneyReq", "#btn_sidebar_agent_money_req")
            .on("click.agentMoneyReq", "#btn_sidebar_agent_money_req", function (e) {
                e.preventDefault();
                openAgentMoneyModal();
            });
        $(document)
            .off("click.agentMoneyReq", ".agent-money-chip")
            .on("click.agentMoneyReq", ".agent-money-chip", function (e) {
                e.preventDefault();
                var add = parseInt($(this).attr("data-amt"), 10);
                var $inp = $("#agent_money_req_amount");
                if (isNaN(add) || add === 0) {
                    $inp.val(0);
                    return;
                }
                var cur = parseInt(String($inp.val() || "0").replace(/,/g, ""), 10);
                if (isNaN(cur)) cur = 0;
                $inp.val(cur + add);
            });
        $(document)
            .off("click.agentMoneyReq", "#btn_agent_money_req_submit")
            .on("click.agentMoneyReq", "#btn_agent_money_req_submit", function (e) {
                e.preventDefault();
                submitAgentMoneyRequest();
            });
    });
    window.openAgentMoneyRequestModal = openAgentMoneyModal;
    window.submitAgentMoneyRequest = submitAgentMoneyRequest;
})();


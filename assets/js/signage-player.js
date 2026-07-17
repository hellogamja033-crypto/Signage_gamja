(function ($) {
    "use strict";

    var POLL_MS = 6000;
    var state = {
        deviceNo: "",
        pollUrl: "",
        revision: "",
        mediaMap: {},
        layout: null,
        playing: false,
        slotPlayers: {},
        pollTimer: null
    };

    var VALID_THEMES = ["gov-welcome", "festival", "traffic", "weather-alert", "tourism", "cafe-store"];

    function readJson(id, fallback) {
        var $el = $("#" + id);
        if (!$el.length) return fallback;
        try { return JSON.parse($el.text() || "null") || fallback; }
        catch (e) { return fallback; }
    }

    function normalizeSplit(split) {
        var s = String(split || "2x2").toLowerCase();
        if (s === "1x1") return "1x1";
        if (s === "3col") return "3col";
        return "2x2";
    }

    function slotCount(split) {
        split = normalizeSplit(split);
        if (split === "3col") return 3;
        if (split === "1x1") return 1;
        return 2;
    }

    function normalizeTheme(id) {
        id = String(id || "gov-welcome").toLowerCase();
        return VALID_THEMES.indexOf(id) >= 0 ? id : "gov-welcome";
    }

    function normalizeUrl(url) {
        if (!url) return "";
        if (url.indexOf("http") === 0) return url;
        if (url.charAt(0) === "/") return url;
        return "/" + url;
    }

    function parseDuration(text) {
        if (!text) return 30;
        var p = String(text).split(":");
        if (p.length === 3) {
            return (parseInt(p[0], 10) || 0) * 3600 + (parseInt(p[1], 10) || 0) * 60 + (parseInt(p[2], 10) || 0);
        }
        return parseInt(text, 10) || 30;
    }

    function parseYoutubeId(v) {
        if (!v) return "";
        v = String(v).trim();
        if (/^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
        var m = v.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
        return m ? m[1] : "";
    }

    function applyTheme(themeId) {
        var $frame = $("#sg_player_frame");
        VALID_THEMES.forEach(function (t) { $frame.removeClass("sg-theme-" + t); });
        $frame.addClass("sg-theme-" + normalizeTheme(themeId));
    }

    function applyOrientation(layout) {
        var portrait = (layout.Placement === "세로모드") ||
            (String(layout.Placement || "").indexOf("세로") >= 0);
        var $frame = $("#sg_player_frame");
        $frame.toggleClass("sg-le-preview-frame--portrait", portrait)
            .toggleClass("sg-le-preview-frame--landscape", !portrait);
        $("#sg_player_grid").toggleClass("sg-le-grid-portrait", portrait);
    }

    function renderGrid(layout) {
        var split = normalizeSplit(layout.Split);
        var count = slotCount(split);
        var $grid = $("#sg_player_grid");
        $grid.empty().removeClass("sg-le-grid-1 sg-le-grid-2 sg-le-grid-3 sg-le-grid-portrait");
        var cls = split === "3col" ? "sg-le-grid-3" : split === "1x1" ? "sg-le-grid-1" : "sg-le-grid-2";
        $grid.addClass("sg-le-preview-grid " + cls);
        for (var i = 1; i <= count; i++) {
            $grid.append('<div class="sg-le-preview-cell" data-slot-no="' + i + '">' + i + "단</div>");
        }
    }

    function applyCharacter(layout) {
        var ch = layout.Character || {};
        var $slot = $("#sg_player_character");
        $slot.removeClass("sg-le-character-slot--bl sg-le-character-slot--br sg-le-character-slot--tl is-visible");
        if (!ch.Enabled) {
            $slot.empty();
            return;
        }
        var pos = ch.Position || "bl";
        $slot.addClass("sg-le-character-slot--" + pos + " is-visible").empty();
        if (ch.MediaFileId && state.mediaMap[ch.MediaFileId]) {
            $slot.append($("<img>").attr("src", normalizeUrl(state.mediaMap[ch.MediaFileId].FileUrl)).attr("alt", "character"));
        } else {
            $slot.append('<span class="sg-le-character-placeholder">🐤</span>');
        }
    }

    function applyTicker(layout) {
        var ticker = layout.Ticker;
        var $t = $("#sg_player_ticker");
        if (!ticker || !ticker.Enabled || !ticker.Text) {
            $t.addClass("d-none").text("");
            return;
        }
        $t.removeClass("d-none").text(ticker.Text);
    }

    function showEmergency(em) {
        if (!em) {
            $("#sg_player_emergency").addClass("d-none");
            return true;
        }
        stopPlayback();
        $("#sg_player_stage").addClass("d-none");
        $("#sg_player_idle").addClass("d-none");
        $("#sg_player_emergency_title").text(em.Title || "긴급 안내");
        $("#sg_player_emergency_msg").text(em.Message || "");
        $("#sg_player_emergency").removeClass("d-none");
        return false;
    }

    function showIdle(msg) {
        stopPlayback();
        $("#sg_player_stage").addClass("d-none");
        $("#sg_player_emergency").addClass("d-none");
        $("#sg_player_idle_msg").text(msg || "CMS에서 재생을 시작하세요");
        $("#sg_player_idle").removeClass("d-none");
    }

    function showStage() {
        $("#sg_player_idle").addClass("d-none");
        $("#sg_player_emergency").addClass("d-none");
        $("#sg_player_stage").removeClass("d-none");
    }

    function cell(slotNo) {
        return $("#sg_player_grid .sg-le-preview-cell[data-slot-no='" + slotNo + "']");
    }

    function stopPlayback() {
        state.playing = false;
        Object.keys(state.slotPlayers).forEach(function (k) {
            var p = state.slotPlayers[k];
            if (p.timer) clearTimeout(p.timer);
            if (p.video) { p.video.pause(); p.video = null; }
            if (p.iframe) { p.iframe.src = "about:blank"; p.iframe = null; }
        });
        state.slotPlayers = {};
    }

    function startPlayback(layout) {
        stopPlayback();
        state.playing = true;
        var split = normalizeSplit(layout.Split);
        var count = slotCount(split);
        for (var i = 1; i <= count; i++) {
            var slot = (layout.Slots || []).find(function (s) { return s.SlotNo === i; });
            var items = slot && slot.Items ? slot.Items.slice() : [];
            state.slotPlayers[i] = { items: items, index: 0, timer: null, video: null, iframe: null };
            playSlotNext(i);
        }
    }

    function playSlotNext(slotNo) {
        if (!state.playing) return;
        var p = state.slotPlayers[slotNo];
        if (!p || !p.items.length) return;
        if (p.index >= p.items.length) {
            p.index = 0;
        }
        var item = p.items[p.index];
        playItem(slotNo, item, function () {
            if (!state.playing) return;
            p.index++;
            playSlotNext(slotNo);
        });
    }

    function playItem(slotNo, item, done) {
        var $c = cell(slotNo);
        if (!$c.length) { done(); return; }
        $c.empty().addClass("sg-le-preview-cell--playing");
        var sec = parseDuration(item.DurationText);
        var type = item.ContentType || "image";

        if (type === "youtube") {
            var ytId = parseYoutubeId(item.YoutubeId);
            if (ytId) {
                var iframe = document.createElement("iframe");
                iframe.className = "sg-le-preview-youtube";
                iframe.src = "https://www.youtube.com/embed/" + ytId + "?autoplay=1&mute=1&playsinline=1";
                iframe.setAttribute("allow", "autoplay; encrypted-media");
                $c.append(iframe);
                state.slotPlayers[slotNo].iframe = iframe;
            } else {
                $c.append('<div class="sg-le-preview-placeholder">YouTube</div>');
            }
            state.slotPlayers[slotNo].timer = setTimeout(done, sec * 1000);
            return;
        }
        if (type === "weather") {
            $c.append('<div class="sg-le-preview-placeholder">☀ 날씨<br>' + (item.WeatherRegion || "지역") + "</div>");
            state.slotPlayers[slotNo].timer = setTimeout(done, sec * 1000);
            return;
        }
        if (type === "video" && item.MediaFileId && state.mediaMap[item.MediaFileId]) {
            var v = document.createElement("video");
            v.className = "sg-le-preview-media";
            v.src = normalizeUrl(state.mediaMap[item.MediaFileId].FileUrl);
            v.autoplay = true;
            v.muted = true;
            v.playsInline = true;
            v.onended = done;
            v.onerror = function () { state.slotPlayers[slotNo].timer = setTimeout(done, Math.min(sec, 3) * 1000); };
            state.slotPlayers[slotNo].video = v;
            $c.append(v);
            v.play().catch(function () {
                state.slotPlayers[slotNo].timer = setTimeout(done, sec * 1000);
            });
            return;
        }
        if (type === "image" && item.MediaFileId && state.mediaMap[item.MediaFileId]) {
            $c.append($("<img>").attr({
                src: normalizeUrl(state.mediaMap[item.MediaFileId].FileUrl),
                class: "sg-le-preview-media",
                alt: ""
            }));
        } else {
            $c.append('<div class="sg-le-preview-placeholder">콘텐츠 없음</div>');
        }
        state.slotPlayers[slotNo].timer = setTimeout(done, sec * 1000);
    }

    function buildMediaMap(files) {
        var map = {};
        (files || []).forEach(function (f) { map[f.Id] = f; });
        return map;
    }

    function applyPayload(data) {
        if (!data) return;
        if (data.Revision && data.Revision === state.revision && !data.Emergency) {
            if (data.PlaybackStatus === "재생중" && state.playing) return;
            if (data.PlaybackStatus !== "재생중" && !state.playing) return;
        }
        state.revision = data.Revision || "";

        if (!showEmergency(data.Emergency)) return;

        state.mediaMap = buildMediaMap(data.MediaFiles);
        state.layout = data.Layout || {};

        if (data.PowerStatus !== "ON") {
            showIdle("전원 OFF — 대기 중");
            return;
        }

        if (data.PlaybackStatus !== "재생중") {
            showIdle("재생 대기 중");
            return;
        }

        showStage();
        applyTheme(state.layout.ThemeId);
        applyOrientation(state.layout);
        renderGrid(state.layout);
        applyCharacter(state.layout);
        applyTicker(state.layout);
        startPlayback(state.layout);
    }

    function poll() {
        if (!state.deviceNo) return;
        $.getJSON(state.pollUrl, { id: state.deviceNo }, function (res) {
            $("#sg_player_offline").addClass("d-none");
            if (!res || !res.success) {
                if (res && res.expired) showIdle("라이선스 만료");
                else $("#sg_player_offline").removeClass("d-none");
                return;
            }
            applyPayload(res.data);
        }).fail(function () {
            $("#sg_player_offline").removeClass("d-none");
        });
    }

    $(function () {
        state.deviceNo = $("#sg_player_app").data("device-no") || "";
        state.pollUrl = readJson("sg_player_poll_url", "/SignagePlayer/Poll");
        if (!state.deviceNo) return;
        poll();
        state.pollTimer = setInterval(poll, POLL_MS);
        document.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    });
})(jQuery);

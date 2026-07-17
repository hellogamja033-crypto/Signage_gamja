(function ($) {
    "use strict";

    var mediaOptions = [];
    var activeSlotNo = 1;
    var divisionPlaylists = {};
    var mediaPickerTargetRow = null;
    var mediaPickerMode = "playlist";
    var mediaPickerFilterType = "";
    var dashboardPreviewMode = false;
    var dashboardLayout = null;
    var dashboardScreenMode = "";
    var playbackState = {
        playing: false,
        mode: null,
        statusInterval: null,
        lastStatusSecond: -1,
        slotPlayers: {}
    };

    function createSlotPlayer(items) {
        return {
            items: items || [],
            itemIndex: 0,
            timer: null,
            activeVideo: null,
            activeIframe: null,
            itemDurationSec: 0,
            itemStartedAt: 0,
            finished: false
        };
    }

    function getSinglePlayer() {
        return playbackState.slotPlayers[activeSlotNo];
    }

    function readJson(id, fallback) {
        var $el = $("#" + id);
        if (!$el.length) return fallback;
        try { return JSON.parse($el.text() || "null") || fallback; }
        catch (e) { return fallback; }
    }

    function mediaLabelById(id) {
        var found = mediaOptions.find(function (m) { return m.Id === id; });
        if (!found) return "";
        return found.OriginalName + " (" + mediaTypeLabel(found.MediaType) + ")";
    }

    function mediaTypeLabel(type) {
        if (type === "video") return "영상";
        if (type === "image") return "이미지";
        if (type === "pdf") return "PDF";
        return type || "파일";
    }

    function formatFileSize(bytes) {
        var n = parseInt(bytes, 10) || 0;
        if (n >= 1048576) return (n / 1048576).toFixed(1) + " MB";
        if (n >= 1024) return (n / 1024).toFixed(1) + " KB";
        return n + " B";
    }

    function normalizeMediaUrl(url) {
        if (!url) return "";
        if (url.indexOf("http://") === 0 || url.indexOf("https://") === 0) return url;
        if (url.charAt(0) === "/") return url;
        return "/" + url;
    }

    function setMediaSelection($row, mediaId) {
        var id = parseInt(mediaId, 10) || 0;
        $row.find(".sg-le-media-id").val(id || "");
        updateMediaDisplay($row);
        $row.find(".sg-le-media-clear").toggleClass("d-none", !id);
    }

    function mergeMediaOptions(files) {
        if (!files || !files.length) return;
        files.forEach(function (f) {
            var idx = mediaOptions.findIndex(function (m) { return m.Id === f.Id; });
            if (idx >= 0) mediaOptions[idx] = f;
            else mediaOptions.push(f);
        });
    }

    function showMediaPickerModal() {
        var $modal = $("#sgMediaPickerModal");
        if (!$modal.length) return;
        if (!$modal.parent().is("body")) $modal.appendTo(document.body);
        $modal.modal("show");
        setTimeout(function () {
            $modal.css({ opacity: 1 });
            $modal.find(".modal-dialog, .modal-content").css({ opacity: 1, transform: "none" });
        }, 0);
    }

    function hideMediaPickerModal() {
        var $modal = $("#sgMediaPickerModal");
        if (!$modal.length) return;
        $modal.modal("hide");
    }

    function renderMediaPickerGrid(files, selectedId) {
        var $grid = $("#sg_media_picker_grid");
        var $empty = $("#sg_media_picker_empty");
        $grid.empty();
        if (!files || !files.length) {
            $empty.removeClass("d-none");
            return;
        }
        $empty.addClass("d-none");
        files.forEach(function (f) {
            var url = normalizeMediaUrl(f.FileUrl);
            var isSelected = selectedId && f.Id === selectedId;
            var $card = $('<button type="button" class="sg-media-picker-card"></button>')
                .attr("data-id", f.Id)
                .toggleClass("is-selected", !!isSelected);
            var $thumb = $('<div class="sg-media-picker-thumb"></div>');
            if (f.MediaType === "image") {
                $thumb.append($('<img>').attr({ src: url, alt: f.OriginalName, loading: "lazy" }));
            } else if (f.MediaType === "video") {
                $thumb.addClass("is-video");
                $thumb.append($('<video muted playsinline preload="metadata"></video>').attr("src", url));
                $thumb.append('<span class="sg-media-picker-play"><i class="fas fa-play"></i></span>');
            } else {
                $thumb.addClass("is-file");
                $thumb.append('<i class="fas fa-file-alt"></i>');
            }
            $card.append($thumb);
            $card.append(
                '<div class="sg-media-picker-meta">' +
                '<span class="sg-media-picker-name" title="' + escapeHtml(f.OriginalName) + '">' + escapeHtml(f.OriginalName) + '</span>' +
                '<span class="sg-media-picker-sub">' + mediaTypeLabel(f.MediaType) + " · " + formatFileSize(f.FileSize) + "</span>" +
                "</div>"
            );
            $grid.append($card);
        });
    }

    function escapeHtml(text) {
        return String(text || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function parseYoutubeVideoId(input) {
        var s = $.trim(String(input || ""));
        if (!s) return "";
        var patterns = [
            /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/))([a-zA-Z0-9_-]{11})/,
            /[?&]v=([a-zA-Z0-9_-]{11})/,
            /^([a-zA-Z0-9_-]{11})$/
        ];
        for (var i = 0; i < patterns.length; i++) {
            var m = s.match(patterns[i]);
            if (m && m[1]) return m[1];
        }
        return "";
    }

    function buildYoutubeEmbedUrl(videoId) {
        var params = [
            "autoplay=1",
            "mute=1",
            "playsinline=1",
            "rel=0",
            "modestbranding=1",
            "enablejsapi=1"
        ].join("&");
        return "https://www.youtube.com/embed/" + encodeURIComponent(videoId) + "?" + params;
    }

    function getMediaListUrl() {
        return readJson("sg_media_list_url", null) || "/Signage/ListMediaFiles";
    }

    function loadMediaPickerList() {
        var keyword = $.trim($("#sg_media_picker_keyword").val());
        var filter = mediaPickerFilterType || "";
        $("#sg_media_picker_loading").removeClass("d-none");
        $("#sg_media_picker_empty").addClass("d-none");
        $("#sg_media_picker_grid").empty();
        $.getJSON(getMediaListUrl(), { keyword: keyword, mediaType: filter }, function (res) {
            $("#sg_media_picker_loading").addClass("d-none");
            if (!res || !res.success) {
                $("#sg_media_picker_empty").removeClass("d-none");
                return;
            }
            mergeMediaOptions(res.files);
            var selectedId = 0;
            if (mediaPickerMode === "character") {
                selectedId = parseInt($("#sg_le_character_media_id").val(), 10) || 0;
            } else if (mediaPickerTargetRow && mediaPickerTargetRow.length) {
                selectedId = parseInt(mediaPickerTargetRow.find(".sg-le-media-id").val(), 10) || 0;
            }
            renderMediaPickerGrid(res.files, selectedId);
        }).fail(function () {
            $("#sg_media_picker_loading").addClass("d-none");
            $("#sg_media_picker_empty").removeClass("d-none");
        });
    }

    function openMediaPicker($row) {
        mediaPickerMode = "playlist";
        mediaPickerTargetRow = $row;
        var contentType = $row.find(".sg-le-content-type").val();
        mediaPickerFilterType = (contentType === "image" || contentType === "video") ? contentType : "";
        $("#sgMediaPickerModalTitle").text(
            contentType === "video" ? "영상 파일 선택" :
            contentType === "image" ? "이미지 파일 선택" : "파일보관함에서 선택"
        );
        $(".sg-media-picker-filter .btn").removeClass("active");
        $('.sg-media-picker-filter .btn[data-filter="' + mediaPickerFilterType + '"]').addClass("active");
        if (mediaPickerFilterType) {
            $('.sg-media-picker-filter .btn[data-filter=""]').removeClass("active");
        }
        showMediaPickerModal();
        loadMediaPickerList();
    }

    function openCharacterMediaPicker() {
        mediaPickerMode = "character";
        mediaPickerTargetRow = null;
        mediaPickerFilterType = "image";
        $("#sgMediaPickerModalTitle").text("캐릭터 이미지 선택");
        $(".sg-media-picker-filter .btn").removeClass("active");
        $('.sg-media-picker-filter .btn[data-filter="image"]').addClass("active");
        showMediaPickerModal();
        loadMediaPickerList();
    }

    function fillMediaSelect($sel, selectedId) {
        if (!$sel.length) return;
        if ($sel.is("select")) {
            $sel.empty().append('<option value="">선택</option>');
            mediaOptions.forEach(function (m) {
                var label = m.OriginalName + " (" + mediaTypeLabel(m.MediaType) + ")";
                $sel.append($("<option>").val(m.Id).text(label));
            });
            if (selectedId) $sel.val(String(selectedId));
        } else {
            $sel.val(selectedId || "");
        }
    }

    function getMediaById(id) {
        var mid = parseInt(id, 10);
        if (!mid) return null;
        return mediaOptions.find(function (m) { return m.Id === mid; }) || null;
    }

    function parseDurationText(text) {
        var s = (text || "00:00:30").trim();
        var parts = s.split(":");
        if (parts.length === 3) {
            return (parseInt(parts[0], 10) || 0) * 3600 + (parseInt(parts[1], 10) || 0) * 60 + (parseInt(parts[2], 10) || 0);
        }
        if (parts.length === 2) {
            return (parseInt(parts[0], 10) || 0) * 60 + (parseInt(parts[1], 10) || 0);
        }
        var n = parseInt(s, 10);
        return isNaN(n) || n <= 0 ? 30 : n;
    }

    function previewCell(slotNo) {
        if (dashboardPreviewMode) {
            return $("#sg_dash_preview_grid .sg-le-preview-cell[data-slot-no='" + slotNo + "']");
        }
        return $(".sg-le-preview-cell[data-slot-no='" + slotNo + "']");
    }

    function showDashboardIdle() {
        $("#sg_preview_idle").removeClass("d-none");
        $("#sg_dash_preview_player").addClass("d-none");
    }

    function showDashboardPlayer() {
        $("#sg_preview_idle").addClass("d-none");
        $("#sg_dash_preview_player").removeClass("d-none");
    }

    function isPortraitMode(modeStr) {
        if (!modeStr) return false;
        return String(modeStr).indexOf("세로") >= 0;
    }

    function resolveDashboardPortrait(layout) {
        layout = layout || dashboardLayout || {};
        if (layout.Placement === "세로모드") return true;
        if (layout.Placement === "가로모드") return false;
        return isPortraitMode(dashboardScreenMode);
    }

    function renderDashboardPreviewGrid(layout) {
        layout = layout || dashboardLayout || {};
        var split = normalizeLayoutSplit(layout.Split || "2x2");
        var $grid = $("#sg_dash_preview_grid");
        if (!$grid.length) return;
        $grid.empty().removeClass("sg-le-grid-1 sg-le-grid-2 sg-le-grid-3 sg-le-grid-portrait");
        var cls = split === "3col" ? "sg-le-grid-3" : split === "1x1" ? "sg-le-grid-1" : "sg-le-grid-2";
        $grid.addClass("sg-le-preview-grid " + cls);
        var portrait = resolveDashboardPortrait(layout);
        var $frame = $("#sg_dash_preview_frame");
        applyPreviewTheme(layout.ThemeId || "gov-welcome", $frame);
        $frame.toggleClass("sg-le-preview-frame--portrait", portrait)
            .toggleClass("sg-le-preview-frame--landscape", !portrait);
        $grid.toggleClass("sg-le-grid-portrait", portrait);
        var count = slotCountForSplit(split);
        for (var i = 1; i <= count; i++) {
            $grid.append(buildPreviewCellLabel(i, false));
        }
    }

    function initDashboardPreview(layout, mediaFiles, screenMode) {
        dashboardPreviewMode = true;
        dashboardLayout = layout || {};
        dashboardScreenMode = screenMode || "";
        mediaOptions = mediaFiles || [];
        divisionPlaylists = {};
        activeSlotNo = 1;
        var split = normalizeLayoutSplit(dashboardLayout.Split || "2x2");
        var count = slotCountForSplit(split);
        for (var i = 1; i <= count; i++) {
            var slot = (dashboardLayout.Slots || []).find(function (s) { return s.SlotNo === i; });
            divisionPlaylists[i] = slotItemsFromModel(slot);
        }
        renderDashboardPreviewGrid(dashboardLayout);
        showDashboardIdle();
    }

    function startDashboardPlayback() {
        if (!dashboardPreviewMode) return;
        if (playbackState.playing) stopPlayback();
        showDashboardPlayer();
        var split = normalizeLayoutSplit(dashboardLayout ? dashboardLayout.Split : "2x2");
        var count = slotCountForSplit(split);
        playbackState.mode = "all";
        playbackState.playing = true;
        playbackState.slotPlayers = {};
        var started = 0;
        for (var i = 1; i <= count; i++) {
            var items = (divisionPlaylists[i] || []).slice();
            playbackState.slotPlayers[i] = createSlotPlayer(items);
            if (!items.length) playbackState.slotPlayers[i].finished = true;
            else started++;
        }
        if (!started) return;
        startAllModeStatusTimer();
        for (var j = 1; j <= count; j++) {
            if (!playbackState.slotPlayers[j].finished) playNextForSlot(j);
        }
    }

    function applyPreviewFrameOrientation() {
        var isPortrait = $("#sg_le_placement").val() === "세로모드";
        var $frame = $("#sg_le_preview_frame");
        if (!$frame.length) return;
        $frame.toggleClass("sg-le-preview-frame--portrait", isPortrait)
            .toggleClass("sg-le-preview-frame--landscape", !isPortrait);
        $("#sg_le_preview_grid").toggleClass("sg-le-grid-portrait", isPortrait);
    }

    function buildPreviewCellLabel(slotNo, isActive) {
        var labels = ["①", "②", "③", "④", "⑤"];
        var active = isActive ? " sg-le-preview-cell--active" : "";
        return '<div class="sg-le-preview-cell' + active + '" data-slot-no="' + slotNo + '">' +
            (labels[slotNo - 1] || slotNo) + "<br><small>" + slotNo + "단</small></div>";
    }

    function setPlaybackButtons(playing, mode) {
        if (dashboardPreviewMode) return;
        var $single = $("#sg_le_playback_toggle");
        var $all = $("#sg_le_playback_all_toggle");
        var stopHtml = '<span>재생중</span> <i class="fas fa-stop ms-1" aria-hidden="true"></i>';
        var singleIdle = '<i class="fas fa-play" aria-hidden="true"></i> <span>선택 단 미리보기</span>';
        var allIdle = '<i class="fas fa-play" aria-hidden="true"></i> <span>전체 단 미리보기</span>';

        if (!playing) {
            $single.removeClass("btn-danger").addClass("btn-outline-primary").html(singleIdle).prop("disabled", false);
            $all.removeClass("btn-danger").addClass("btn-outline-primary").html(allIdle).prop("disabled", false);
            return;
        }
        if (mode === "single") {
            $single.removeClass("btn-outline-primary").addClass("btn-danger").html(stopHtml).prop("disabled", false);
            $all.prop("disabled", true).removeClass("btn-danger").addClass("btn-outline-primary").html(allIdle);
        } else {
            $all.removeClass("btn-outline-primary").addClass("btn-danger").html(stopHtml).prop("disabled", false);
            $single.prop("disabled", true).removeClass("btn-danger").addClass("btn-outline-primary").html(singleIdle);
        }
    }

    function highlightPlaylistRow(index) {
        var $rows = $("#sg_le_slots_wrap .sg-le-playlist-item");
        $rows.removeClass("sg-le-playlist-item--playing")
            .find(".sg-le-playlist-progress-fill").css("width", "0%");
        if (index >= 0 && index < $rows.length) {
            var $row = $rows.eq(index);
            $row.addClass("sg-le-playlist-item--playing");
            if ($row[0] && $row[0].scrollIntoView) {
                $row[0].scrollIntoView({ block: "nearest", behavior: "smooth" });
            }
        }
    }

    function updatePlaylistProgressBars() {
        if (!playbackState.playing || playbackState.mode !== "single") return;
        var player = getSinglePlayer();
        if (!player) return;
        var elapsed = (Date.now() - player.itemStartedAt) / 1000;
        var dur = player.itemDurationSec;
        var pct = dur > 0 ? Math.min(100, (elapsed / dur) * 100) : 0;
        $("#sg_le_slots_wrap .sg-le-playlist-item--playing")
            .find(".sg-le-playlist-progress-fill").css("width", pct + "%");
    }

    function clearPlaybackStatusTimer() {
        if (playbackState.statusInterval) {
            clearInterval(playbackState.statusInterval);
            playbackState.statusInterval = null;
        }
    }

    function updatePlaybackStatusText(elapsedSec) {
        if (playbackState.mode !== "single") return;
        var player = getSinglePlayer();
        if (!player || !player.items.length) return;
        var dur = player.itemDurationSec;
        var elapsed = Math.min(Math.max(0, elapsedSec), dur);
        $("#sg_le_playback_status").text(
            activeSlotNo + "단 · " + (player.itemIndex + 1) + " / " + player.items.length +
            " · " + formatDurationLabel(elapsed) + " / " + formatDurationLabel(dur)
        );
    }

    function updateAllModeStatus() {
        var keys = Object.keys(playbackState.slotPlayers);
        var playing = 0;
        var done = 0;
        keys.forEach(function (k) {
            var p = playbackState.slotPlayers[k];
            if (p.finished) done++;
            else if (p.items.length) playing++;
        });
        $("#sg_le_playback_status").text(
            "전체 · " + keys.length + "단 동시 재생 · 진행 " + playing + " · 완료 " + done
        );
    }

    function startPlaybackStatusTimer(player, sec) {
        clearPlaybackStatusTimer();
        player.itemDurationSec = Math.max(1, sec);
        player.itemStartedAt = Date.now();
        playbackState.lastStatusSecond = -1;
        updatePlaybackStatusText(0);
        updatePlaylistProgressBars();
        playbackState.statusInterval = setInterval(function () {
            if (!playbackState.playing) return;
            if (playbackState.mode === "all") {
                updateAllModeStatus();
                return;
            }
            var elapsedSec = Math.floor((Date.now() - player.itemStartedAt) / 1000);
            if (elapsedSec !== playbackState.lastStatusSecond) {
                playbackState.lastStatusSecond = elapsedSec;
                updatePlaybackStatusText(elapsedSec);
            }
            updatePlaylistProgressBars();
        }, 100);
    }

    function startAllModeStatusTimer() {
        clearPlaybackStatusTimer();
        updateAllModeStatus();
        playbackState.statusInterval = setInterval(function () {
            if (!playbackState.playing || playbackState.mode !== "all") return;
            updateAllModeStatus();
        }, 1000);
    }

    function stopPlayback() {
        playbackState.playing = false;
        playbackState.mode = null;
        clearPlaybackStatusTimer();

        Object.keys(playbackState.slotPlayers).forEach(function (slotNo) {
            var player = playbackState.slotPlayers[slotNo];
            if (player.timer) {
                clearTimeout(player.timer);
                player.timer = null;
            }
            if (player.activeVideo) {
                player.activeVideo.pause();
                player.activeVideo.onended = null;
                player.activeVideo.onerror = null;
                player.activeVideo = null;
            }
            if (player.activeIframe) {
                player.activeIframe.src = "about:blank";
                player.activeIframe = null;
            }
            cleanupPlaybackMedia(previewCell(slotNo));
        });

        playbackState.slotPlayers = {};
        highlightPlaylistRow(-1);
        $("#sg_le_slots_wrap .sg-le-playlist-item")
            .find(".sg-le-playlist-progress-fill").css("width", "0%");
        setPlaybackButtons(false);
        $("#sg_le_playback_status").text("");
        if (dashboardPreviewMode) {
            renderDashboardPreviewGrid(dashboardLayout);
            showDashboardIdle();
            return;
        }
        renderPreviewGrid($("#sg_le_split").val(), true);
    }

    function cleanupPlaybackMedia($cell) {
        if (!$cell || !$cell.length) return;
        $cell.find("iframe").each(function () {
            this.src = "about:blank";
        });
        var v = $cell.find("video")[0];
        if (v) {
            v.pause();
            v.onended = null;
            v.onerror = null;
        }
    }

    function checkAllSlotsComplete() {
        if (playbackState.mode !== "all") return;
        var allFinished = true;
        Object.keys(playbackState.slotPlayers).forEach(function (k) {
            if (!playbackState.slotPlayers[k].finished) allFinished = false;
        });
        if (!allFinished) return;
        if (dashboardPreviewMode) {
            Object.keys(playbackState.slotPlayers).forEach(function (k) {
                var p = playbackState.slotPlayers[k];
                p.itemIndex = 0;
                p.finished = !p.items.length;
            });
            Object.keys(playbackState.slotPlayers).forEach(function (k) {
                var slotNo = parseInt(k, 10);
                if (!playbackState.slotPlayers[k].finished) playNextForSlot(slotNo);
            });
            return;
        }
        $("#sg_le_playback_status").text("재생 완료");
        stopPlayback();
    }

    function playNextForSlot(slotNo) {
        if (!playbackState.playing) return;
        var player = playbackState.slotPlayers[slotNo];
        if (!player || player.finished) return;

        if (!player.items.length) {
            player.finished = true;
            if (playbackState.mode === "single") {
                $("#sg_le_playback_status").text("재생할 항목이 없습니다.");
                stopPlayback();
            } else {
                checkAllSlotsComplete();
            }
            return;
        }

        if (player.itemIndex >= player.items.length) {
            player.finished = true;
            if (playbackState.mode === "single") {
                $("#sg_le_playback_status").text("재생 완료");
                stopPlayback();
            } else {
                checkAllSlotsComplete();
            }
            return;
        }

        var item = player.items[player.itemIndex];
        if (playbackState.mode === "single" && slotNo === activeSlotNo) {
            highlightPlaylistRow(player.itemIndex);
        }

        playItemInCell(slotNo, item, function () {
            if (!playbackState.playing) return;
            player.itemIndex++;
            playNextForSlot(slotNo);
        });
    }

    function formatDurationLabel(sec) {
        var h = Math.floor(sec / 3600);
        var m = Math.floor((sec % 3600) / 60);
        var s = sec % 60;
        return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
    }

    function scheduleItemDuration(finish, sec, player) {
        if (player.timer) {
            clearTimeout(player.timer);
            player.timer = null;
        }
        player.timer = setTimeout(finish, Math.max(1, sec) * 1000);
    }

    function playItemInCell(slotNo, item, onDone) {
        var player = playbackState.slotPlayers[slotNo];
        var $cell = previewCell(slotNo);
        if (!$cell.length || !player) {
            onDone();
            return;
        }
        cleanupPlaybackMedia($cell);
        $cell.empty().addClass("sg-le-preview-cell--playing");

        var finished = false;
        function finish() {
            if (finished) return;
            finished = true;
            if (player.timer) {
                clearTimeout(player.timer);
                player.timer = null;
            }
            if (player.activeVideo) {
                player.activeVideo.pause();
                player.activeVideo = null;
            }
            if (player.activeIframe) {
                player.activeIframe.src = "about:blank";
                player.activeIframe = null;
            }
            onDone();
        }

        var sec = parseDurationText(item.DurationText);
        var type = item.ContentType || "image";
        if (type === "youtube") {
            var youtubeId = parseYoutubeVideoId(item.YoutubeId);
            if (!youtubeId) {
                $cell.append('<div class="sg-le-preview-placeholder">유튜브 ID/URL 오류<br>' + escapeHtml(item.YoutubeId || "") + "</div>");
                var ytBadSec = Math.min(sec, 3);
                if (playbackState.mode === "single" && slotNo === activeSlotNo) startPlaybackStatusTimer(player, ytBadSec);
                scheduleItemDuration(finish, ytBadSec, player);
                return;
            }
            var iframe = document.createElement("iframe");
            iframe.className = "sg-le-preview-youtube";
            iframe.src = buildYoutubeEmbedUrl(youtubeId);
            iframe.title = "YouTube preview";
            iframe.setAttribute("allow", "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share");
            iframe.setAttribute("allowfullscreen", "true");
            iframe.setAttribute("frameborder", "0");
            player.activeIframe = iframe;
            $cell.append(iframe);
            if (playbackState.mode === "single" && slotNo === activeSlotNo) startPlaybackStatusTimer(player, sec);
            scheduleItemDuration(finish, sec, player);
            return;
        }
        if (type === "weather") {
            $cell.append('<div class="sg-le-preview-placeholder">날씨<br>' + escapeHtml(item.WeatherRegion || "지역") + "</div>");
            if (playbackState.mode === "single" && slotNo === activeSlotNo) startPlaybackStatusTimer(player, sec);
            scheduleItemDuration(finish, sec, player);
            return;
        }
        if (type !== "image" && type !== "video") {
            $cell.append('<div class="sg-le-preview-placeholder">재생 불가</div>');
            var badSec = Math.min(sec, 2);
            if (playbackState.mode === "single" && slotNo === activeSlotNo) startPlaybackStatusTimer(player, badSec);
            scheduleItemDuration(finish, badSec, player);
            return;
        }

        var media = getMediaById(item.MediaFileId);
        if (!media || !media.FileUrl) {
            $cell.append('<div class="sg-le-preview-placeholder">파일 미선택</div>');
            var emptySec = Math.min(sec, 2);
            if (playbackState.mode === "single" && slotNo === activeSlotNo) startPlaybackStatusTimer(player, emptySec);
            scheduleItemDuration(finish, emptySec, player);
            return;
        }

        var url = normalizeMediaUrl(media.FileUrl);

        if (type === "video" || media.MediaType === "video") {
            var video = document.createElement("video");
            video.className = "sg-le-preview-media";
            video.src = url;
            video.autoplay = true;
            video.muted = true;
            video.playsInline = true;
            player.activeVideo = video;
            $cell.append(video);
            video.play().catch(function () { /* still wait full duration */ });
            if (playbackState.mode === "single" && slotNo === activeSlotNo) startPlaybackStatusTimer(player, sec);
            scheduleItemDuration(finish, sec, player);
            return;
        }

        var img = document.createElement("img");
        img.className = "sg-le-preview-media";
        img.alt = media.OriginalName || "";
        img.src = url;
        $cell.append(img);
        if (playbackState.mode === "single" && slotNo === activeSlotNo) startPlaybackStatusTimer(player, sec);
        scheduleItemDuration(finish, sec, player);
    }

    function collectActiveSlotItemsFromDom() {
        var items = [];
        $("#sg_le_slots_wrap .sg-le-playlist-item").each(function (idx) {
            var item = collectItemFromRow($(this));
            item.ItemNo = idx + 1;
            items.push(item);
        });
        return items;
    }

    function startSinglePlayback() {
        if (playbackState.playing) stopPlayback();
        saveActiveDivisionFromDom();
        var items = collectActiveSlotItemsFromDom();
        divisionPlaylists[activeSlotNo] = items.slice();

        playbackState.mode = "single";
        playbackState.playing = true;
        playbackState.slotPlayers = {};
        playbackState.slotPlayers[activeSlotNo] = createSlotPlayer(items);

        setPlaybackButtons(true, "single");
        renderPreviewGrid($("#sg_le_split").val(), true);
        playNextForSlot(activeSlotNo);
    }

    function startAllPlayback() {
        if (playbackState.playing) stopPlayback();
        saveActiveDivisionFromDom();
        var split = $("#sg_le_split").val();
        var count = slotCountForSplit(split);

        playbackState.mode = "all";
        playbackState.playing = true;
        playbackState.slotPlayers = {};

        var started = 0;
        for (var i = 1; i <= count; i++) {
            var items = (divisionPlaylists[i] || []).slice();
            playbackState.slotPlayers[i] = createSlotPlayer(items);
            if (!items.length) playbackState.slotPlayers[i].finished = true;
            else started++;
        }

        if (!started) {
            playbackState.playing = false;
            playbackState.mode = null;
            $("#sg_le_playback_status").text("재생할 항목이 없습니다.");
            playbackState.slotPlayers = {};
            return;
        }

        setPlaybackButtons(true, "all");
        renderPreviewGrid(split, true);
        startAllModeStatusTimer();

        for (var j = 1; j <= count; j++) {
            if (!playbackState.slotPlayers[j].finished) {
                playNextForSlot(j);
            }
        }
    }

    function toggleSinglePlayback() {
        if (playbackState.playing && playbackState.mode === "single") stopPlayback();
        else if (!playbackState.playing) startSinglePlayback();
    }

    function toggleAllPlayback() {
        if (playbackState.playing && playbackState.mode === "all") stopPlayback();
        else if (!playbackState.playing) startAllPlayback();
    }

    function normalizeLayoutSplit(split) {
        var s = String(split || "2x2").toLowerCase();
        if (s === "1x1") return "1x1";
        if (s === "3col") return "3col";
        if (s === "2col" || s === "2x2" || s === "2x1" || s === "1x2") return "2x2";
        return "2x2";
    }

    var VALID_THEMES = ["gov-welcome", "festival", "traffic", "weather-alert", "tourism", "cafe-store"];

    function normalizeThemeId(themeId) {
        var t = String(themeId || "gov-welcome").toLowerCase();
        return VALID_THEMES.indexOf(t) >= 0 ? t : "gov-welcome";
    }

    function applyPreviewTheme(themeId, $frame) {
        themeId = normalizeThemeId(themeId);
        $frame = $frame && $frame.length ? $frame : $("#sg_le_preview_frame");
        if (!$frame.length) return themeId;
        VALID_THEMES.forEach(function (id) {
            $frame.removeClass("sg-theme-" + id);
        });
        $frame.addClass("sg-theme-" + themeId);
        if ($("#sg_le_theme_id").length) {
            $("#sg_le_theme_id").val(themeId);
            $("#sg_le_theme_picker .sg-theme-card").removeClass("is-active");
            $("#sg_le_theme_picker .sg-theme-card[data-theme-id='" + themeId + "']").addClass("is-active");
        }
        return themeId;
    }

    function ensureCharacterSlot($frame) {
        $frame = $frame && $frame.length ? $frame : $("#sg_le_preview_frame");
        if (!$frame.length) return;
        if (!$frame.find(".sg-le-character-slot").length) {
            $frame.append('<div class="sg-le-character-slot sg-le-character-slot--bl" id="sg_le_character_slot">' +
                '<span class="sg-le-character-placeholder">🐤</span></div>');
        }
    }

    function updateCharacterPreview() {
        var $frame = $("#sg_le_preview_frame");
        if (!$frame.length) return;
        ensureCharacterSlot($frame);
        var $slot = $("#sg_le_character_slot");
        var enabled = $("#sg_le_character_enabled").is(":checked");
        var pos = $("#sg_le_character_position").val() || "bl";
        $slot.removeClass("sg-le-character-slot--bl sg-le-character-slot--br sg-le-character-slot--tl")
            .addClass("sg-le-character-slot--" + pos)
            .toggleClass("is-visible", enabled);
        if (!enabled) return;
        var mediaId = parseInt($("#sg_le_character_media_id").val(), 10);
        $slot.empty();
        if (mediaId) {
            var found = mediaOptions.find(function (m) { return m.Id === mediaId; });
            if (found && found.FileUrl) {
                $slot.append($("<img>").attr({ src: normalizeMediaUrl(found.FileUrl), alt: "character" }));
                return;
            }
        }
        $slot.append('<span class="sg-le-character-placeholder">🐤</span>');
    }

    function updateCharacterMediaDisplay() {
        var id = parseInt($("#sg_le_character_media_id").val(), 10);
        $("#sg_le_character_media_display").val(id ? mediaLabelById(id) : "");
        $("#sg_le_character_clear").toggleClass("d-none", !id);
    }

    function setCharacterMedia(mediaId) {
        $("#sg_le_character_media_id").val(parseInt(mediaId, 10) || "");
        updateCharacterMediaDisplay();
        updateCharacterPreview();
    }

    function slotCountForSplit(split) {
        split = normalizeLayoutSplit(split);
        if (split === "3col") return 3;
        if (split === "1x1") return 1;
        return 2;
    }

    function defaultPlaylistItem(itemNo) {
        return {
            ItemNo: itemNo || 1,
            ContentType: "image",
            DurationText: "00:30:00"
        };
    }

    function renderPreviewGrid(split, keepPlayback) {
        if (!keepPlayback && playbackState.playing) stopPlayback();
        split = normalizeLayoutSplit(split || $("#sg_le_split").val() || "2x2");
        var $grid = $("#sg_le_preview_grid");
        if (!$grid.length) return;
        $grid.empty().removeClass("sg-le-grid-1 sg-le-grid-2 sg-le-grid-3");
        var cls = split === "3col" ? "sg-le-grid-3" : split === "1x1" ? "sg-le-grid-1" : "sg-le-grid-2";
        $grid.addClass("sg-le-preview-grid " + cls);
        var count = slotCountForSplit(split);
        for (var i = 1; i <= count; i++) {
            $grid.append(buildPreviewCellLabel(i, i === activeSlotNo));
        }
        applyPreviewFrameOrientation();
    }

    function toggleItemTypeFields($row) {
        var type = $row.find(".sg-le-content-type").val();
        $row.find(".sg-le-media-wrap").toggleClass("d-none", type === "youtube" || type === "weather");
        $row.find(".sg-le-youtube-wrap").toggleClass("d-none", type !== "youtube");
        $row.find(".sg-le-weather-wrap").toggleClass("d-none", type !== "weather");
    }

    function updateMediaDisplay($row) {
        var id = parseInt($row.find(".sg-le-media-id").val(), 10);
        $row.find(".sg-le-media-display").val(id ? mediaLabelById(id) : "");
        $row.find(".sg-le-media-clear").toggleClass("d-none", !id);
    }

    function buildPlaylistItemRow(item) {
        var tpl = $("#sg_le_playlist_item_tpl").html().replace(/\{\{itemNo\}\}/g, item.ItemNo || 1);
        var $row = $(tpl);
        $row.find(".sg-le-content-type").val(item.ContentType || "image");
        fillMediaSelect($row.find(".sg-le-media-id"), item.MediaFileId);
        updateMediaDisplay($row);
        $row.find(".sg-le-duration").val(item.DurationText || "00:30:00");
        $row.find(".sg-le-youtube-id").val(item.YoutubeId || "");
        $row.find(".sg-le-weather-region").val(item.WeatherRegion || "");
        toggleItemTypeFields($row);
        return $row;
    }

    function collectItemFromRow($row) {
        return {
            ItemNo: parseInt($row.data("item-no"), 10) || 1,
            ContentType: $row.find(".sg-le-content-type").val(),
            MediaFileId: parseInt($row.find(".sg-le-media-id").val(), 10) || null,
            DurationText: $row.find(".sg-le-duration").val(),
            YoutubeId: $row.find(".sg-le-youtube-id").val(),
            WeatherRegion: $row.find(".sg-le-weather-region").val()
        };
    }

    function saveActiveDivisionFromDom() {
        var items = [];
        $("#sg_le_slots_wrap .sg-le-playlist-item").each(function (idx) {
            var item = collectItemFromRow($(this));
            item.ItemNo = idx + 1;
            items.push(item);
        });
        divisionPlaylists[activeSlotNo] = items;
    }

    function renderPlaylistForDivision(slotNo) {
        var items = divisionPlaylists[slotNo] || [];
        var $wrap = $("#sg_le_slots_wrap").empty();
        items.forEach(function (item) {
            $wrap.append(buildPlaylistItemRow(item));
        });
    }

    function renderSlotTabs(count) {
        var $tabs = $("#sg_le_slot_tabs").empty();
        for (var i = 1; i <= count; i++) {
            var $btn = $('<button type="button" class="btn btn-sm btn-outline-secondary sg-le-slot-tab"></button>')
                .text(i + "단")
                .attr("data-slot-no", i);
            if (i === activeSlotNo) $btn.addClass("active");
            $tabs.append($btn);
        }
    }

    function showActiveDivision() {
        renderSlotTabs(slotCountForSplit($("#sg_le_split").val()));
        renderPlaylistForDivision(activeSlotNo);
        if (!playbackState.playing) {
            $(".sg-le-preview-cell").removeClass("sg-le-preview-cell--active sg-le-preview-cell--playing");
            $(".sg-le-preview-cell[data-slot-no='" + activeSlotNo + "']").addClass("sg-le-preview-cell--active");
        }
    }

    function switchDivision(slotNo) {
        saveActiveDivisionFromDom();
        if (playbackState.playing) stopPlayback();
        activeSlotNo = slotNo;
        showActiveDivision();
    }

    function slotItemsFromModel(slot) {
        if (!slot) return [];
        if (slot.Items && slot.Items.length) return slot.Items.slice();
        if (slot.ContentType) {
            return [{
                ItemNo: 1,
                ContentType: slot.ContentType,
                MediaFileId: slot.MediaFileId,
                DurationText: slot.DurationText || "00:30:00",
                YoutubeId: slot.YoutubeId,
                WeatherRegion: slot.WeatherRegion
            }];
        }
        return [];
    }

    function rebuildDivisions(split, existingSlots) {
        var count = slotCountForSplit(split);
        saveActiveDivisionFromDom();

        var next = {};
        for (var i = 1; i <= count; i++) {
            if (divisionPlaylists[i] && divisionPlaylists[i].length) {
                next[i] = divisionPlaylists[i];
                continue;
            }
            var slot = (existingSlots || []).find(function (s) { return s.SlotNo === i; });
            next[i] = slotItemsFromModel(slot);
        }
        divisionPlaylists = next;
        if (activeSlotNo > count) activeSlotNo = 1;

        renderPreviewGrid(split);
        showActiveDivision();
    }

    function addPlaylistItem() {
        saveActiveDivisionFromDom();
        var items = divisionPlaylists[activeSlotNo] || [];
        var item = defaultPlaylistItem(items.length + 1);
        items.push(item);
        divisionPlaylists[activeSlotNo] = items;
        $("#sg_le_slots_wrap").append(buildPlaylistItemRow(item));
    }

    function removePlaylistItem($row) {
        saveActiveDivisionFromDom();
        var idx = $row.index();
        var items = (divisionPlaylists[activeSlotNo] || []).slice();
        items.splice(idx, 1);
        items.forEach(function (it, i) { it.ItemNo = i + 1; });
        divisionPlaylists[activeSlotNo] = items;
        renderPlaylistForDivision(activeSlotNo);
    }

    function syncTickerUi() {
        var enabled = $("#sg_le_ticker_enabled").is(":checked");
        var mode = $("input[name='sg_le_ticker_mode']:checked").val() || "news";
        var $region = $("#sg_le_ticker_region");
        var $text = $("#sg_le_ticker_text");
        $("input[name='sg_le_ticker_mode']").prop("disabled", !enabled);
        if (!enabled) {
            $region.prop("disabled", true);
            $text.prop("disabled", true);
            return;
        }
        $region.prop("disabled", mode !== "news");
        $text.prop("disabled", mode !== "manual");
    }

    function applyLayoutToForm(layout) {
        layout = layout || {};
        applyPreviewTheme(layout.ThemeId || "gov-welcome");
        if (layout.Character) {
            $("#sg_le_character_enabled").prop("checked", !!layout.Character.Enabled);
            $("#sg_le_character_position").val(layout.Character.Position || "bl");
            $("#sg_le_character_media_id").val(layout.Character.MediaFileId || "");
        } else {
            $("#sg_le_character_enabled").prop("checked", false);
            $("#sg_le_character_position").val("bl");
            $("#sg_le_character_media_id").val("");
        }
        updateCharacterMediaDisplay();
        $("#sg_le_placement").val(layout.Placement || "가로모드");
        $("#sg_le_split").val(normalizeLayoutSplit(layout.Split || "2x2"));
        $("#sg_le_disaster").prop("checked", !!layout.DisasterPopup);
        if (layout.Ticker) {
            $("#sg_le_ticker_enabled").prop("checked", !!layout.Ticker.Enabled);
            $("#sg_le_ticker_text").val(layout.Ticker.Text || "");
            $("#sg_le_ticker_region").val(layout.Ticker.Region || "");
            var mode = layout.Ticker.Mode;
            if (!mode) {
                mode = layout.Ticker.Text && !layout.Ticker.Region ? "manual" : "news";
            }
            $("input[name='sg_le_ticker_mode'][value='" + mode + "']").prop("checked", true);
            syncTickerUi();
        }
        if (layout.OperatingHours) {
            var oh = layout.OperatingHours;
            $("#sg_le_op_start_date").val(oh.StartDate || "");
            $("#sg_le_op_start_h").val(oh.StartHour != null ? oh.StartHour : 9);
            $("#sg_le_op_start_m").val(oh.StartMinute != null ? oh.StartMinute : 0);
            $("#sg_le_op_end_date").val(oh.EndDate || "");
            $("#sg_le_op_end_h").val(oh.EndHour != null ? oh.EndHour : 18);
            $("#sg_le_op_end_m").val(oh.EndMinute != null ? oh.EndMinute : 0);
            $("#sg_le_op_repeat").prop("checked", !!oh.Repeat);
        }

        divisionPlaylists = {};
        activeSlotNo = 1;
        var split = normalizeLayoutSplit(layout.Split || "2x2");
        var count = slotCountForSplit(split);
        for (var i = 1; i <= count; i++) {
            var slot = (layout.Slots || []).find(function (s) { return s.SlotNo === i; });
            divisionPlaylists[i] = slotItemsFromModel(slot);
        }
        renderPreviewGrid(split);
        showActiveDivision();
        applyPreviewFrameOrientation();
        updateCharacterPreview();
    }

    function loadTemplateLayoutFromSelect() {
        var id = parseInt($("#sg_le_template_select").val(), 10);
        if (!id) {
            if (typeof Swal !== "undefined") Swal.fire("안내", "적용할 템플릿을 선택하세요.", "info");
            return;
        }
        $.getJSON("/Signage/LoadTemplateLayout", { id: id }, function (res) {
            if (res && res.success && res.layout) {
                applyLayoutToForm(res.layout);
            } else if (typeof Swal !== "undefined") {
                Swal.fire("오류", (res && res.message) || "템플릿을 불러올 수 없습니다.", "error");
            }
        }).fail(function () {
            if (typeof Swal !== "undefined") Swal.fire("오류", "템플릿을 불러올 수 없습니다.", "error");
        });
    }

    function collectLayoutFromForm() {
        saveActiveDivisionFromDom();
        var split = $("#sg_le_split").val();
        var count = slotCountForSplit(split);
        var slots = [];
        for (var i = 1; i <= count; i++) {
            slots.push({
                SlotNo: i,
                SlotLabel: i + "단",
                Items: (divisionPlaylists[i] || []).slice()
            });
        }
        return {
            ThemeId: normalizeThemeId($("#sg_le_theme_id").val()),
            Character: {
                Enabled: $("#sg_le_character_enabled").is(":checked"),
                MediaFileId: parseInt($("#sg_le_character_media_id").val(), 10) || null,
                Position: $("#sg_le_character_position").val() || "bl"
            },
            Placement: $("#sg_le_placement").val(),
            Split: split,
            DisasterPopup: $("#sg_le_disaster").is(":checked"),
            Ticker: {
                Enabled: $("#sg_le_ticker_enabled").is(":checked"),
                Mode: $("input[name='sg_le_ticker_mode']:checked").val() || "news",
                Text: $("#sg_le_ticker_text").val(),
                Region: $("#sg_le_ticker_region").val()
            },
            Slots: slots,
            OperatingHours: {
                StartDate: $("#sg_le_op_start_date").val(),
                StartHour: parseInt($("#sg_le_op_start_h").val(), 10) || 0,
                StartMinute: parseInt($("#sg_le_op_start_m").val(), 10) || 0,
                EndDate: $("#sg_le_op_end_date").val(),
                EndHour: parseInt($("#sg_le_op_end_h").val(), 10) || 0,
                EndMinute: parseInt($("#sg_le_op_end_m").val(), 10) || 0,
                Repeat: $("#sg_le_op_repeat").is(":checked")
            }
        };
    }

    window.SignageLayoutEditor = {
        init: function () {
            if (!$(".sg-layout-editor").length) return;
            mediaOptions = readJson("sg_media_options", []);
            var layout = readJson("sg_layout_initial", null);
            applyLayoutToForm(layout);

            $("#sg_le_split").on("change", function () {
                rebuildDivisions($(this).val(), collectLayoutFromForm().Slots);
            });

            $("#sg_le_placement").on("change", function () {
                applyPreviewFrameOrientation();
                if (!playbackState.playing) {
                    renderPreviewGrid($("#sg_le_split").val(), true);
                }
                updateCharacterPreview();
            });

            $("#sg_le_theme_picker").on("click", ".sg-theme-card", function () {
                applyPreviewTheme($(this).data("theme-id"));
            });

            $("#sg_le_character_enabled, #sg_le_character_position").on("change", updateCharacterPreview);
            $("#sg_le_character_pick").on("click", openCharacterMediaPicker);
            $("#sg_le_character_clear").on("click", function () { setCharacterMedia(0); });

            $("#sg_le_playback_toggle").on("click", toggleSinglePlayback);
            $("#sg_le_playback_all_toggle").on("click", toggleAllPlayback);

            $(document).on("click", ".sg-le-slot-tab", function () {
                switchDivision(parseInt($(this).data("slot-no"), 10) || 1);
            });

            $(document).on("click", ".sg-le-preview-cell", function () {
                switchDivision(parseInt($(this).data("slot-no"), 10) || 1);
            });

            $("#sg_le_playlist_add").on("click", addPlaylistItem);

            $(document).on("click", ".sg-le-playlist-remove", function () {
                removePlaylistItem($(this).closest(".sg-le-playlist-item"));
            });

            $(document).on("click", ".sg-le-playlist-item", function (e) {
                if ($(e.target).closest("button, select, input, textarea, label, .sg-le-playlist-remove").length) return;
                $("#sg_le_slots_wrap .sg-le-playlist-item").removeClass("sg-le-playlist-item--selected");
                $(this).addClass("sg-le-playlist-item--selected");
            });

            $(document).on("change", ".sg-le-content-type", function () {
                toggleItemTypeFields($(this).closest(".sg-le-playlist-item"));
            });

            $(document).on("click", ".sg-le-media-pick", function () {
                openMediaPicker($(this).closest(".sg-le-playlist-item"));
            });

            $(document).on("click", ".sg-le-media-clear", function () {
                setMediaSelection($(this).closest(".sg-le-playlist-item"), 0);
            });

            $(document).on("click", ".sg-media-picker-filter .btn", function () {
                $(".sg-media-picker-filter .btn").removeClass("active");
                $(this).addClass("active");
                mediaPickerFilterType = $(this).data("filter") || "";
                loadMediaPickerList();
            });

            $("#sg_media_picker_search").on("click", loadMediaPickerList);
            $("#sg_media_picker_keyword").on("keydown", function (e) {
                if (e.which === 13) {
                    e.preventDefault();
                    loadMediaPickerList();
                }
            });
            $("#sg_media_picker_refresh").on("click", loadMediaPickerList);

            $(document).on("click", ".sg-media-picker-card", function () {
                var id = parseInt($(this).data("id"), 10);
                if (mediaPickerMode === "character") {
                    setCharacterMedia(id);
                    hideMediaPickerModal();
                    return;
                }
                if (!mediaPickerTargetRow || !mediaPickerTargetRow.length) return;
                setMediaSelection(mediaPickerTargetRow, id);
                hideMediaPickerModal();
            });

            $("#sgMediaPickerModal").on("hidden.bs.modal", function () {
                mediaPickerTargetRow = null;
                mediaPickerMode = "playlist";
            });

            $("#sg_le_ticker_enabled, input[name='sg_le_ticker_mode']").on("change", syncTickerUi);

            $("#sg_le_template_select").on("change", loadTemplateLayoutFromSelect);
            $("#sg_le_template_apply").on("click", loadTemplateLayoutFromSelect);

            $("#sg_le_ai_generate").on("click", function () {
                var prompt = $.trim($("#sg_le_ai_prompt").val());
                if (!prompt) {
                    if (typeof Swal !== "undefined") Swal.fire("안내", "원하는 화면을 설명해 주세요.", "info");
                    return;
                }
                var $btn = $(this).prop("disabled", true);
                $.post("/Signage/GenerateAiLayout", {
                    prompt: prompt,
                    placement: $("#sg_le_placement").val(),
                    split: $("#sg_le_split").val(),
                    __RequestVerificationToken: $('input[name="__RequestVerificationToken"]').val()
                }, function (res) {
                    $btn.prop("disabled", false);
                    if (res && res.success && res.layout) {
                        applyLayoutToForm(res.layout);
                        if (typeof Swal !== "undefined") Swal.fire({ icon: "success", title: res.message || "생성 완료", timer: 1200, showConfirmButton: false });
                    } else if (typeof Swal !== "undefined") Swal.fire("오류", (res && res.message) || "생성 실패", "error");
                }).fail(function () {
                    $btn.prop("disabled", false);
                    if (typeof Swal !== "undefined") Swal.fire("오류", "서버 통신 실패", "error");
                });
            });
        },
        collect: collectLayoutFromForm
    };

    window.SignageDashboardPreview = {
        init: function (layout, mediaFiles, screenMode) {
            if (playbackState.playing) stopPlayback();
            dashboardPreviewMode = false;
            initDashboardPreview(layout, mediaFiles, screenMode);
        },
        start: startDashboardPlayback,
        stop: function () {
            if (!dashboardPreviewMode) return;
            stopPlayback();
        },
        reload: function (deviceId, screenMode, callback) {
            if (typeof screenMode === "function") {
                callback = screenMode;
                screenMode = "";
            }
            $.getJSON("/Signage/LoadDeviceScheduleLayout", { deviceId: deviceId }, function (res) {
                if (res && res.success) {
                    var mode = res.screenMode || screenMode || "";
                    window.SignageDashboardPreview.init(res.layout, res.mediaFiles || [], mode);
                    if (callback) callback(res);
                }
            });
        }
    };

    $(function () {
        SignageLayoutEditor.init();
    });
})(jQuery);

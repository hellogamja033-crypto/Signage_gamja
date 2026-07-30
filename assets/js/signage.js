(function ($) {
    "use strict";

    function getAntiForgery() {
        return $('input[name="__RequestVerificationToken"]').val()
            || $('meta[name="csrf-token"]').attr("content");
    }

    function selectedIds() {
        return $(".sg-row-check:checked").map(function () {
            return parseInt($(this).val(), 10);
        }).get();
    }

    function reloadWithDevice(id) {
        var url = new URL(window.location.href);
        if (id) {
            url.searchParams.set("selectedId", id);
        }
        window.location.href = url.toString();
    }

    function parseSignageDate(value) {
        if (value == null || value === "") return null;
        if (value instanceof Date && !isNaN(value.getTime())) return value;
        if (typeof value === "number") {
            var numDate = new Date(value);
            return isNaN(numDate.getTime()) ? null : numDate;
        }
        if (typeof value !== "string") return null;
        var msMatch = value.match(/\/Date\((-?\d+)\)\//);
        if (msMatch) {
            var parsedMs = new Date(parseInt(msMatch[1], 10));
            return isNaN(parsedMs.getTime()) ? null : parsedMs;
        }
        if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
            var isoDate = new Date(value.substring(0, 10) + "T00:00:00");
            return isNaN(isoDate.getTime()) ? null : isoDate;
        }
        if (/^\d{4}\.\d{2}\.\d{2}/.test(value)) {
            var parts = value.substring(0, 10).split(".");
            return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        }
        var parsed = new Date(value);
        return isNaN(parsed.getTime()) ? null : parsed;
    }

    function formatSignageDate(value, emptyText) {
        if (emptyText === undefined) emptyText = "—";
        var d = parseSignageDate(value);
        if (!d) return value ? String(value) : emptyText;
        var y = d.getFullYear();
        var m = (d.getMonth() + 1).toString().padStart(2, "0");
        var day = d.getDate().toString().padStart(2, "0");
        return y + "-" + m + "-" + day;
    }

    function renderInfoHtml(device) {
        var connClass = device.ConnectionStatus === "연결" ? "on" : "off";
        var lastCmd = "";
        if (device.LastCommand) {
            lastCmd = device.LastCommand;
            var cmdAt = parseSignageDate(device.LastCommandAt);
            if (cmdAt) {
                lastCmd += " (" + (cmdAt.getMonth() + 1).toString().padStart(2, "0") + "-" +
                    cmdAt.getDate().toString().padStart(2, "0") + " " +
                    cmdAt.getHours().toString().padStart(2, "0") + ":" +
                    cmdAt.getMinutes().toString().padStart(2, "0") + ")";
            }
        }
        return (
            '<div class="sg-detail-info">' +
            '<dl class="sg-info-list">' +
            '<div class="sg-info-row"><dt>단말기번호</dt><dd id="sg_f_device_no">' + (device.DeviceNo || "") + '</dd></div>' +
            '<div class="sg-info-row"><dt>단말기명</dt><dd id="sg_f_device_name">' + (device.DeviceName || "") + '</dd></div>' +
            '<div class="sg-info-row"><dt>설치지역</dt><dd id="sg_f_install_region">' + (device.InstallRegion || "—") + '</dd></div>' +
            '<div class="sg-info-row"><dt>화면모드</dt><dd id="sg_f_screen_mode">' + (device.ScreenMode || "") + '</dd></div>' +
            '<div class="sg-info-row"><dt>등록일</dt><dd id="sg_f_registered_at">' + formatSignageDate(device.RegisteredAt, "") + '</dd></div>' +
            '<div class="sg-info-row"><dt>만료일</dt><dd id="sg_f_expires_at">' + formatSignageDate(device.ExpiresAt) + '</dd></div>' +
            '<div class="sg-info-row"><dt>재생편성표</dt><dd id="sg_f_schedule">' + (device.ScheduleName || "—") + '</dd></div>' +
            '<div class="sg-info-row"><dt>연결상태</dt><dd id="sg_f_connection"><span class="sg-status sg-status-' + connClass + '">' + (device.ConnectionStatus || "") + '</span></dd></div>' +
            '<div class="sg-info-row"><dt>재생상태</dt><dd id="sg_f_playback">' + (device.PlaybackStatus || "") + '</dd></div>' +
            (lastCmd ? '<div class="sg-info-row"><dt>최근명령</dt><dd id="sg_f_last_cmd">' + lastCmd + '</dd></div>' : '') +
            '</dl>' +
            '<div class="sg-control-group">' +
            '<div class="sg-control-group-head">재생 제어</div>' +
            '<div class="sg-control-bar">' +
            '<button type="button" class="btn btn-sm btn-success sg-cmd" data-cmd="play_start"><i class="fas fa-play me-1"></i>재생 시작</button>' +
            '<button type="button" class="btn btn-sm btn-secondary sg-cmd" data-cmd="play_stop"><i class="fas fa-stop me-1"></i>재생 중지</button>' +
            '</div></div>' +
            '<div class="sg-control-group">' +
            '<div class="sg-control-group-head">단말 제어</div>' +
            '<div class="sg-control-bar">' +
            '<button type="button" class="btn btn-sm btn-outline-secondary sg-cmd" data-cmd="power_on"><i class="fas fa-power-off me-1"></i>전원 관리</button>' +
            '<button type="button" class="btn btn-sm btn-outline-secondary sg-cmd" data-cmd="reboot"><i class="fas fa-sync-alt me-1"></i>재부팅</button>' +
            '</div></div></div>'
        );
    }

    function renderPreviewHtml(device) {
        return (
            '<div class="sg-preview-wrap">' +
            '<div class="sg-preview-idle" id="sg_preview_idle">재생 대기 중</div>' +
            '<div class="sg-dash-preview-player d-none" id="sg_dash_preview_player">' +
            '<div class="sg-le-preview-frame sg-le-preview-frame--landscape" id="sg_dash_preview_frame">' +
            '<div class="sg-le-preview-grid" id="sg_dash_preview_grid"></div></div></div></div>'
        );
    }

    function readJsonScript(id, fallback) {
        var $el = $("#" + id);
        if (!$el.length) return fallback;
        try { return JSON.parse($el.text() || "null") || fallback; }
        catch (e) { return fallback; }
    }

    function syncDashboardPreview(device) {
        if ($(".sg-page").data("page-mode") !== "dashboard" || !window.SignageDashboardPreview) return;
        if (!device || !device.Id) return;
        SignageDashboardPreview.reload(device.Id, device.ScreenMode || "", function () {
            if (device.PlaybackStatus === "재생중") SignageDashboardPreview.start();
            else SignageDashboardPreview.stop();
        });
    }

    function applyDeviceDetail(device) {
        $("#sg_detail_wrap").attr("data-device-id", device.Id);
        $("#sg_info_body").html(renderInfoHtml(device));
        if ($(".sg-page").data("page-mode") === "dashboard") {
            $("#sg_preview_body").html(renderPreviewHtml(device));
            syncDashboardPreview(device);
        } else {
            $("#sg_preview_body").html(renderPreviewHtml(device));
        }
    }

    function deleteByUrl(ids, url, onSuccess) {
        $.ajax({
            url: url,
            type: "POST",
            traditional: true,
            data: { ids: ids, __RequestVerificationToken: getAntiForgery() },
            success: function (res) {
                if (res && res.success) {
                    if (onSuccess) onSuccess(res);
                    else window.location.reload();
                } else if (typeof Swal !== "undefined") {
                    Swal.fire("오류", (res && res.message) || "삭제 실패", "error");
                }
            },
            error: function () {
                if (typeof Swal !== "undefined") Swal.fire("오류", "서버 통신 실패", "error");
            }
        });
    }

    function deleteDevices(ids, onSuccess) {
        deleteByUrl(ids, "/Signage/DeleteDevices", onSuccess);
    }

    function rowDeleteConfig(pageMode) {
        var map = {
            device: { url: "/Signage/DeleteDevices", text: "이 단말기를 삭제할까요?" },
            template: { url: "/Signage/DeleteTemplates", text: "이 템플릿을 삭제할까요?" },
            notice: { url: "/Signage/DeleteNotices", text: "이 공지를 삭제할까요?" },
            product: { url: "/Signage/DeleteProducts", text: "이 제품을 삭제할까요?" },
            files: { url: "/Signage/DeleteFiles", text: "이 파일을 삭제할까요?" }
        };
        return map[pageMode] || null;
    }

    function updateDeviceRow($row, device) {
        if (!$row.length || !device) return;
        $row.find(".sg-col-online .sg-status")
            .attr("class", "sg-status sg-status-" + (device.ConnectionStatus === "연결" ? "on" : "off"))
            .text(device.ConnectionStatus || "");

        var powerOn = String(device.PowerStatus || "").toUpperCase() === "ON";
        var $power = $row.find(".sg-power-status");
        $power.toggleClass("sg-power-status--on", powerOn)
            .toggleClass("sg-power-status--off", !powerOn);
        $power.contents().filter(function () { return this.nodeType === 3; }).remove();
        $power.append(document.createTextNode(powerOn ? "전원On" : "전원Off"));

        var isPlaying = device.PlaybackStatus === "재생중";
        var isExpired = String($row.data("expired")) === "1";
        var $cell = $row.find(".sg-playback-cell");
        $cell.toggleClass("sg-playback-cell--expired", isExpired);
        $cell.find(".sg-playback-label--play")
            .text(isPlaying ? "재생중" : "재생")
            .toggleClass("sg-playback-label--active", isPlaying);
        $cell.find(".sg-playback-btn--play").prop("disabled", isPlaying || isExpired);
        $cell.find(".sg-playback-btn--stop").prop("disabled", !isPlaying || isExpired);
    }

    function updateRowStatus($row, device) {
        updateDeviceRow($row, device);
    }

    function sendCommand(deviceId, command, options) {
        options = options || {};
        $.ajax({
            url: "/Signage/DeviceCommand",
            type: "POST",
            data: { id: deviceId, command: command, __RequestVerificationToken: getAntiForgery() },
            success: function (res) {
                if (!res || !res.success) {
                    if (typeof Swal !== "undefined") Swal.fire("오류", (res && res.message) || "명령 실패", "error");
                    return;
                }
                if (!options.silent && typeof Swal !== "undefined") {
                    Swal.fire({ icon: "success", title: res.message, timer: 1200, showConfirmButton: false });
                }
                var pageMode = $(".sg-page").data("page-mode");
                if (res.device) {
                    var $row = $('.sg-device-row[data-id="' + res.device.Id + '"]');
                    updateDeviceRow($row, res.device);
                }
                if (pageMode === "dashboard" && res.device) {
                    if ($("#sg_detail_wrap").data("device-id") == res.device.Id) {
                        applyDeviceDetail(res.device);
                    }
                } else if (pageMode !== "device" && !options.skipReload) {
                    window.location.reload();
                }
            },
            error: function () {
                if (typeof Swal !== "undefined") Swal.fire("오류", "서버 통신 실패", "error");
            }
        });
    }

    function confirmDelete(ids, url, emptyMsg) {
        if (!ids.length) {
            if (typeof Swal !== "undefined") Swal.fire("알림", emptyMsg || "삭제할 항목을 선택하세요.", "info");
            return;
        }
        var doDelete = function () {
            $.ajax({
                url: url,
                type: "POST",
                traditional: true,
                data: { ids: ids, __RequestVerificationToken: getAntiForgery() },
                success: function (res) {
                    if (res && res.success) window.location.reload();
                    else if (typeof Swal !== "undefined") Swal.fire("오류", (res && res.message) || "삭제 실패", "error");
                }
            });
        };
        if (typeof Swal !== "undefined") {
            Swal.fire({ title: "삭제 확인", text: ids.length + "건을 삭제할까요?", icon: "warning", showCancelButton: true, confirmButtonText: "삭제" })
                .then(function (r) { if (r.isConfirmed) doDelete(); });
        } else if (confirm("삭제할까요?")) {
            doDelete();
        }
    }

    function addScheduleItemRow(data) {
        var $tpl = $($("#sg_sch_item_tpl").html());
        if (data) {
            if (data.MediaFileId) $tpl.find(".sg-sch-media").val(data.MediaFileId);
            if (data.Title) $tpl.find(".sg-sch-title").val(data.Title);
            if (data.StartTime) $tpl.find(".sg-sch-start").val(data.StartTime);
            if (data.EndTime) $tpl.find(".sg-sch-end").val(data.EndTime);
        }
        $("#sg_sch_items_wrap").append($tpl);
    }

    function ensureModalOnBody($modal) {
        if ($modal.length && !$modal.parent().is("body")) {
            $modal.appendTo(document.body);
        }
    }

    function fixModalVisible($modal) {
        $modal.css({ opacity: 1 });
        $modal.find(".modal-dialog, .modal-content").css({ opacity: 1, transform: "none" });
    }

    function clearModalFixStyles($modal) {
        $modal.css({ opacity: "", display: "" });
        $modal.find(".modal-dialog, .modal-content").css({ opacity: "", transform: "" });
    }

    function hideSignageModal($modal) {
        if (!$modal || !$modal.length) return;
        $modal.modal("hide");
        setTimeout(function () {
            if ($modal.hasClass("in") || $modal.is(":visible")) {
                $modal.removeClass("in show").css("display", "none");
                clearModalFixStyles($modal);
                $("body").removeClass("modal-open");
                $(".modal-backdrop").remove();
            }
        }, 350);
    }

    function showSignageModal(selector) {
        var $modal = $(selector);
        if (!$modal.length) return;
        ensureModalOnBody($modal);
        $modal.off("shown.bs.modal.sgfix hidden.bs.modal.sgfix")
            .on("shown.bs.modal.sgfix", function () {
                fixModalVisible($modal);
            })
            .on("hidden.bs.modal.sgfix", function () {
                clearModalFixStyles($modal);
            });
        $modal.modal("show");
        setTimeout(function () { fixModalVisible($modal); }, 0);
    }

    function mountSignageModals() {
        $(".sg-page .modal, .modal.sg-signage-modal").each(function () {
            ensureModalOnBody($(this));
        });
    }

    function bindSignageModalDismiss() {
        $(document).on("click", ".sg-signage-modal [data-dismiss=\"modal\"], .sg-signage-modal .close", function (e) {
            e.preventDefault();
            hideSignageModal($(this).closest(".sg-signage-modal"));
        });
    }

    $(function () {
        mountSignageModals();
        bindSignageModalDismiss();
        var $page = $(".sg-page");
        if (!$page.length) return;
        var pageMode = $page.data("page-mode");

        if (pageMode === "dashboard" && $("#sg_detail_wrap").data("device-id")) {
            var dashLayout = readJsonScript("sg_dash_layout_initial", null);
            var dashMedia = readJsonScript("sg_dash_media_options", []);
            var dashScreenMode = readJsonScript("sg_dash_screen_mode", "");
            var dashStatus = readJsonScript("sg_dash_playback_status", "");
            if (window.SignageDashboardPreview && dashLayout) {
                SignageDashboardPreview.init(dashLayout, dashMedia, dashScreenMode);
                if (dashStatus === "재생중") SignageDashboardPreview.start();
            }
        }

        $("#sg_check_all").on("change", function () {
            $(".sg-row-check").prop("checked", $(this).prop("checked"));
        });

        $page.on("click", ".sg-device-row td:not(.sg-col-check):not(.sg-col-no):not(.sg-col-action)", function () {
            if ($page.data("page-mode") !== "dashboard") return;
            var id = $(this).closest("tr").data("id");
            reloadWithDevice(id);
        });

        $page.on("click", ".sg-btn-connect", function (e) {
            e.stopPropagation();
            var id = $(this).data("id");
            if (!id) return;
            sendCommand(id, "connect", { silent: false });
        });

        $page.on("click", ".sg-btn-row-delete", function (e) {
            e.stopPropagation();
            var id = parseInt($(this).data("id"), 10);
            if (!id) return;
            var cfg = rowDeleteConfig(pageMode);
            if (!cfg) return;
            var doDelete = function () {
                deleteByUrl([id], cfg.url);
            };
            if (typeof Swal !== "undefined") {
                Swal.fire({ title: "삭제 확인", text: cfg.text, icon: "warning", showCancelButton: true, confirmButtonText: "삭제" })
                    .then(function (r) { if (r.isConfirmed) doDelete(); });
            } else if (confirm("삭제할까요?")) {
                doDelete();
            }
        });

        $page.on("click", ".sg-cmd", function () {
            var deviceId = $("#sg_detail_wrap").data("device-id");
            if (!deviceId) return;
            sendCommand(deviceId, $(this).data("cmd"));
        });

        $page.on("click", ".sg-row-cmd", function (e) {
            e.stopPropagation();
            e.preventDefault();
            if ($(this).prop("disabled")) return;
            var deviceId = $(this).closest("tr.sg-device-row").data("id");
            if (!deviceId) return;
            sendCommand(deviceId, $(this).data("cmd"), { silent: false });
        });

        $("#sg_btn_delete").on("click", function () {
            var ids = selectedIds();
            if (pageMode === "device") {
                if (!ids.length) {
                    if (typeof Swal !== "undefined") Swal.fire("알림", "삭제할 단말기를 선택하세요.", "info");
                    return;
                }
                var doDelete = function () { deleteDevices(ids); };
                if (typeof Swal !== "undefined") {
                    Swal.fire({ title: "삭제 확인", text: ids.length + "건을 삭제할까요?", icon: "warning", showCancelButton: true, confirmButtonText: "삭제" })
                        .then(function (r) { if (r.isConfirmed) doDelete(); });
                } else if (confirm("삭제할까요?")) { doDelete(); }
                return;
            }
            var deleteMap = {
                template: { url: "/Signage/DeleteTemplates", msg: "삭제할 템플릿을 선택하세요." },
                files: { url: "/Signage/DeleteFiles", msg: "삭제할 파일을 선택하세요." },
                schedule: { url: "/Signage/DeleteSchedules", msg: "삭제할 편성표를 선택하세요." },
                notice: { url: "/Signage/DeleteNotices", msg: "삭제할 공지를 선택하세요." },
                product: { url: "/Signage/DeleteProducts", msg: "삭제할 제품을 선택하세요." }
            };
            if (deleteMap[pageMode]) {
                confirmDelete(ids, deleteMap[pageMode].url, deleteMap[pageMode].msg);
            }
        });

        $("#sg_btn_new_device").on("click", function () {
            $("#sgDeviceModalTitle").text("단말기 등록");
            $("#sg_form_id").val("0");
            $("#sg_form_name, #sg_form_region, #sg_form_schedule, #sg_form_conn_ctrl, #sg_form_expires").val("");
            $("#sg_form_screen").val("가로모드");
            $("#sg_form_group").val("");
            showSignageModal("#sgDeviceModal");
        });

        $page.on("click", ".sg-template-row td:not(.sg-col-check):not(.sg-col-no):not(.sg-col-action)", function () {
            var href = $(this).closest("tr").data("href");
            if (href) window.location.href = href;
        });

        $page.on("click", ".sg-schedule-device-row", function () {
            var id = $(this).data("id");
            var url = new URL(window.location.href);
            url.searchParams.set("selectedDeviceId", id);
            window.location.href = url.toString();
        });

        $("#sg_tpl_full_save").on("click", function () {
            var layout = window.SignageLayoutEditor ? SignageLayoutEditor.collect() : null;
            $.ajax({
                url: "/Signage/SaveTemplateFull",
                type: "POST",
                data: {
                    Id: parseInt($(".sg-page").data("template-id"), 10) || 0,
                    TemplateName: $("#sg_le_template_name").val(),
                    LayoutSplit: $("#sg_le_split").val(),
                    LayoutJson: JSON.stringify(layout),
                    __RequestVerificationToken: getAntiForgery()
                },
                success: function (res) {
                    if (res && res.success) {
                        if (typeof Swal !== "undefined") Swal.fire({ icon: "success", title: res.message, timer: 1200, showConfirmButton: false });
                        if (res.redirect) window.location.href = res.redirect;
                        else window.location.reload();
                    } else if (typeof Swal !== "undefined") Swal.fire("오류", (res && res.message) || "저장 실패", "error");
                }
            });
        });

        $("#sg_schedule_save").on("click", function () {
            var deviceId = parseInt($(".sg-page").data("device-id"), 10);
            if (!deviceId) return;
            var layout = window.SignageLayoutEditor ? SignageLayoutEditor.collect() : null;
            $.ajax({
                url: "/Signage/SaveDeviceSchedule",
                type: "POST",
                data: {
                    DeviceId: deviceId,
                    TemplateId: parseInt($("#sg_le_template_select").val(), 10) || 0,
                    LayoutSplit: $("#sg_le_split").val(),
                    LayoutJson: JSON.stringify(layout),
                    __RequestVerificationToken: getAntiForgery()
                },
                success: function (res) {
                    if (res && res.success) {
                        if (typeof Swal !== "undefined") Swal.fire({ icon: "success", title: res.message, timer: 1200, showConfirmButton: false });
                        window.location.reload();
                    } else if (typeof Swal !== "undefined") Swal.fire("오류", (res && res.message) || "저장 실패", "error");
                }
            });
        });

        $page.on("click", ".sg-btn-edit", function (e) {
            if (pageMode === "notice") {
                e.stopPropagation();
                var nid = $(this).data("id");
                $.getJSON("/Signage/NoticeDetail", { id: nid }, function (res) {
                    if (!res || !res.success) return;
                    var n = res.notice;
                    $("#sgNoticeModalTitle").text("공지 수정");
                    $("#sg_ntc_id").val(n.Id);
                    $("#sg_ntc_title").val(n.Title);
                    $("#sg_ntc_content").val(n.Content || "");
                    $("#sg_ntc_category").val(n.Category || "공지");
                    $("#sg_ntc_status").val(n.DisplayStatus || "-");
                    showSignageModal("#sgNoticeModal");
                });
                return;
            }
            if (pageMode !== "device") return;
            e.stopPropagation();
            var id = $(this).data("id");
            $.getJSON("/Signage/DeviceDetail", { id: id }, function (res) {
                if (!res || !res.success) return;
                var d = res.device;
                $("#sgDeviceModalTitle").text("단말기 수정");
                $("#sg_form_id").val(d.Id);
                $("#sg_form_name").val(d.DeviceName);
                $("#sg_form_region").val(d.InstallRegion || "");
                $("#sg_form_screen").val(d.ScreenMode || "가로모드");
                $("#sg_form_schedule").val(d.ScheduleId || "");
                $("#sg_form_expires").val(formatSignageDate(d.ExpiresAt, ""));
                showSignageModal("#sgDeviceModal");
            });
        });

        $("#sg_form_save").on("click", function () {
            var payload = {
                Id: parseInt($("#sg_form_id").val(), 10) || 0,
                DeviceName: $("#sg_form_name").val(),
                InstallRegion: $("#sg_form_region").val(),
                ScreenMode: $("#sg_form_screen").val(),
                GroupId: parseInt($("#sg_form_group").val(), 10) || 0,
                ScheduleId: parseInt($("#sg_form_schedule").val(), 10) || 0,
                ScheduleName: "",
                ConnectionControl: $("#sg_form_conn_ctrl").val(),
                ExpiresAt: $("#sg_form_expires").val() || null,
                __RequestVerificationToken: getAntiForgery()
            };
            $.ajax({
                url: "/Signage/SaveDevice",
                type: "POST",
                data: payload,
                success: function (res) {
                    if (res && res.success) window.location.reload();
                    else if (typeof Swal !== "undefined") Swal.fire("오류", (res && res.message) || "저장 실패", "error");
                }
            });
        });

        /* 파일보관함 */
        $("#sg_file_upload").on("change", function () {
            var files = this.files;
            if (!files || !files.length) return;
            var folderId = parseInt($(".sg-page").data("folder-id"), 10) || 0;
            var uploadOne = function (idx) {
                if (idx >= files.length) { window.location.reload(); return; }
                var fd = new FormData();
                fd.append("file", files[idx]);
                if (folderId > 0) fd.append("folderId", folderId);
                fd.append("__RequestVerificationToken", getAntiForgery());
                $.ajax({
                    url: "/Signage/UploadFile",
                    type: "POST",
                    data: fd,
                    processData: false,
                    contentType: false,
                    complete: function () { uploadOne(idx + 1); }
                });
            };
            uploadOne(0);
            $("#sg_file_upload").val("");
        });

        $("#sg_btn_folder_new").on("click", function () {
            var name = prompt("새 폴더명");
            if (!name) return;
            var parentId = parseInt($(".sg-page").data("folder-id"), 10) || 0;
            $.post("/Signage/SaveFolder", { id: 0, parentId: parentId, folderName: name, __RequestVerificationToken: getAntiForgery() }, function (res) {
                if (res && res.success) window.location.reload();
            });
        });

        $("#sg_btn_folder_edit").on("click", function () {
            var folderId = parseInt($(".sg-page").data("folder-id"), 10);
            if (!folderId) { alert("수정할 폴더를 선택하세요."); return; }
            var name = prompt("폴더명");
            if (!name) return;
            $.post("/Signage/SaveFolder", { id: folderId, folderName: name, __RequestVerificationToken: getAntiForgery() }, function (res) {
                if (res && res.success) window.location.reload();
            });
        });

        $("#sg_btn_folder_move").on("click", function () {
            var ids = selectedIds();
            if (!ids.length) { alert("이동할 파일을 선택하세요."); return; }
            var target = prompt("이동할 폴더 ID (0=루트)");
            if (target === null) return;
            $.post("/Signage/MoveFiles", { ids: ids, folderId: parseInt(target, 10) || null, __RequestVerificationToken: getAntiForgery(), traditional: true }, function (res) {
                if (res && res.success) window.location.reload();
            });
        });

        /* 공지사항 */
        $("#sg_btn_new_notice").on("click", function () {
            $("#sgNoticeModalTitle").text("공지 등록");
            $("#sg_ntc_id").val("0");
            $("#sg_ntc_title, #sg_ntc_content").val("");
            $("#sg_ntc_category").val("공지");
            $("#sg_ntc_status").val("-");
            showSignageModal("#sgNoticeModal");
        });

        $("#sg_ntc_save").on("click", function () {
            $.ajax({
                url: "/Signage/SaveNotice",
                type: "POST",
                data: {
                    Id: parseInt($("#sg_ntc_id").val(), 10) || 0,
                    Title: $("#sg_ntc_title").val(),
                    Content: $("#sg_ntc_content").val(),
                    Category: $("#sg_ntc_category").val(),
                    DisplayStatus: $("#sg_ntc_status").val(),
                    __RequestVerificationToken: getAntiForgery()
                },
                success: function (res) {
                    if (res && res.success) window.location.reload();
                    else if (typeof Swal !== "undefined") Swal.fire("오류", (res && res.message) || "저장 실패", "error");
                }
            });
        });

        function recalcProductPrices() {
            var cost = parseFloat($("#sg_prd_cost").val()) || 0;
            var selling = parseFloat($("#sg_prd_selling").val()) || 0;
            var install = parseFloat($("#sg_prd_install").val()) || 0;
            var shipping = parseFloat($("#sg_prd_shipping").val()) || 0;
            var margin = cost > 0 ? ((selling - cost) / cost * 100) : 0;
            var finalPrice = selling + install + shipping;
            $("#sg_prd_margin_display").text(margin.toFixed(1) + "%");
            $("#sg_prd_final_display").text(finalPrice.toLocaleString("ko-KR") + " 원");
            $("#sg_prd_final").val(Math.round(finalPrice));
        }

        if ($page.data("page-mode") === "product-edit") {
            $(".sg-prd-price-input").on("input change", recalcProductPrices);
            recalcProductPrices();

            $("#sg_prd_upload_drawing").on("click", function () {
                var fileInput = $("#sg_prd_drawing_file")[0];
                if (!fileInput || !fileInput.files || !fileInput.files.length) {
                    alert("업로드할 도면 파일을 선택하세요.");
                    return;
                }
                var fd = new FormData();
                fd.append("file", fileInput.files[0]);
                fd.append("productId", parseInt($page.data("product-id"), 10) || 0);
                fd.append("__RequestVerificationToken", getAntiForgery());
                $.ajax({
                    url: "/Signage/UploadProductDrawing",
                    type: "POST",
                    data: fd,
                    processData: false,
                    contentType: false,
                    success: function (res) {
                        if (res && res.success) {
                            $("#sg_prd_drawing").val(res.path);
                            if (typeof Swal !== "undefined") Swal.fire({ icon: "success", title: res.message, timer: 900, showConfirmButton: false });
                            else alert(res.message);
                        } else if (typeof Swal !== "undefined") Swal.fire("오류", (res && res.message) || "업로드 실패", "error");
                    }
                });
            });

            $("#sg_prd_upload_image").on("click", function () {
                var fileInput = $("#sg_prd_image_file")[0];
                if (!fileInput || !fileInput.files || !fileInput.files.length) {
                    alert("업로드할 제품 이미지를 선택하세요.");
                    return;
                }
                var fd = new FormData();
                fd.append("file", fileInput.files[0]);
                fd.append("productId", parseInt($page.data("product-id"), 10) || 0);
                fd.append("__RequestVerificationToken", getAntiForgery());
                $.ajax({
                    url: "/Signage/UploadProductImage",
                    type: "POST",
                    data: fd,
                    processData: false,
                    contentType: false,
                    success: function (res) {
                        if (res && res.success) {
                            $("#sg_prd_image").val(res.path);
                            $("#sg_prd_image_preview").html('<img src="' + res.path + '" alt="제품 이미지" class="img-fluid rounded border" />');
                            if (typeof Swal !== "undefined") Swal.fire({ icon: "success", title: res.message, timer: 900, showConfirmButton: false });
                            else alert(res.message);
                        } else if (typeof Swal !== "undefined") Swal.fire("오류", (res && res.message) || "업로드 실패", "error");
                    }
                });
            });

            $("#sg_prd_save").on("click", function () {
                recalcProductPrices();
                $.ajax({
                    url: "/Signage/SaveProduct",
                    type: "POST",
                    data: {
                        Id: parseInt($page.data("product-id"), 10) || 0,
                        ProductCode: $("#sg_prd_code").val(),
                        ProductName: $("#sg_prd_name").val(),
                        Manufacturer: $("#sg_prd_manufacturer").val(),
                        Category: $("#sg_prd_category").val(),
                        Summary: $("#sg_prd_summary").val(),
                        Chip: $("#sg_prd_chip").val(),
                        PowerSupplyBrand: $("#sg_prd_power_supply").val(),
                        ReceivingCard: $("#sg_prd_receiving_card").val(),
                        ControlProgram: $("#sg_prd_control_program").val(),
                        PowerConsumption: $("#sg_prd_power_consumption").val(),
                        Weight: $("#sg_prd_weight").val(),
                        AsPeriod: $("#sg_prd_as_period").val(),
                        Cost: parseFloat($("#sg_prd_cost").val()) || 0,
                        SellingPrice: parseFloat($("#sg_prd_selling").val()) || 0,
                        InstallationCost: parseFloat($("#sg_prd_install").val()) || 0,
                        ShippingCost: parseFloat($("#sg_prd_shipping").val()) || 0,
                        FinalEstimatePrice: parseFloat($("#sg_prd_final").val()) || 0,
                        DrawingPath: $("#sg_prd_drawing").val(),
                        ImagePath: $("#sg_prd_image").val(),
                        ShowOnHomepage: $("#sg_prd_home").is(":checked"),
                        IsActive: $("#sg_prd_active").is(":checked"),
                        SortOrder: parseInt($("#sg_prd_sort").val(), 10) || 0,
                        __RequestVerificationToken: getAntiForgery()
                    },
                    success: function (res) {
                        if (res && res.success) {
                            if (typeof Swal !== "undefined") {
                                Swal.fire({ icon: "success", title: res.message, timer: 900, showConfirmButton: false })
                                    .then(function () { window.location.href = res.redirect || "/Signage/ProductList"; });
                            } else {
                                window.location.href = res.redirect || "/Signage/ProductList";
                            }
                        } else if (typeof Swal !== "undefined") Swal.fire("오류", (res && res.message) || "저장 실패", "error");
                    }
                });
            });
        }
    });
})(jQuery);

<%@ Page Language="C#" %>
<%@ Import Namespace="System" %>
<%@ Import Namespace="System.Collections.Generic" %>
<%@ Import Namespace="System.Configuration" %>
<%@ Import Namespace="System.Globalization" %>
<%@ Import Namespace="System.IO" %>
<%@ Import Namespace="System.Linq" %>
<%@ Import Namespace="System.Net" %>
<%@ Import Namespace="System.Text" %>
<%@ Import Namespace="System.Web" %>
<%@ Import Namespace="System.Web.Script.Serialization" %>
<script runat="server">
    // 기상청 OpenAPI 프록시 (정선군) — 초단기실황·초단기예보·단기예보(+중기 시도)
    static readonly object Sync = new object();
    static string CacheJson;
    static DateTime CacheUntilUtc = DateTime.MinValue;

    void Page_Load(object sender, EventArgs e)
    {
        Response.Clear();
        Response.ContentType = "application/json; charset=utf-8";
        Response.ContentEncoding = Encoding.UTF8;
        Response.Charset = "utf-8";
        Response.Cache.SetCacheability(HttpCacheability.NoCache);
        ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;

        bool refresh = string.Equals(Request["refresh"], "true", StringComparison.OrdinalIgnoreCase)
            || string.Equals(Request["refresh"], "1", StringComparison.OrdinalIgnoreCase);

        try
        {
            string json;
            lock (Sync)
            {
                if (!refresh && CacheJson != null && DateTime.UtcNow < CacheUntilUtc)
                {
                    json = CacheJson;
                }
                else
                {
                    json = BuildWeatherJson();
                    CacheJson = json;
                    CacheUntilUtc = DateTime.UtcNow.AddMinutes(8);
                }
            }
            Response.Write(json);
        }
        catch (Exception ex)
        {
            var ser = new JavaScriptSerializer();
            Response.Write(ser.Serialize(new Dictionary<string, object> {
                { "success", false },
                { "message", Trunc(ex.Message, 160) },
                { "location", Cfg("KmaLocationLabel", "정선군 정선읍") },
                { "hours", new object[0] },
                { "days", new object[0] },
                { "midAvailable", false },
                { "iconClass", "fas fa-cloud" },
                { "conditionText", "조회 실패" },
                { "source", "기상청 단기예보 OpenAPI" }
            }));
        }
        Response.End();
    }

    string BuildWeatherJson()
    {
        string key = Cfg("KmaServiceKey", "");
        if (string.IsNullOrEmpty(key))
            throw new Exception("KmaServiceKey 미설정");

        int nx = ParseInt(Cfg("KmaNx", "89"), 89);
        int ny = ParseInt(Cfg("KmaNy", "123"), 123);
        string location = Cfg("KmaLocationLabel", "정선군 정선읍");
        DateTime kst = DateTime.UtcNow.AddHours(9);

        string ncstDate, ncstTime, fcstDate, fcstTime, vilDate, vilTime;
        GetNcstBase(kst, out ncstDate, out ncstTime);
        GetFcstBase(kst, out fcstDate, out fcstTime);
        GetVilageBase(kst, out vilDate, out vilTime);

        string baseUrl = "https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0";
        string ncstUrl = string.Format(CultureInfo.InvariantCulture,
            "{0}/getUltraSrtNcst?serviceKey={1}&numOfRows=20&pageNo=1&dataType=JSON&base_date={2}&base_time={3}&nx={4}&ny={5}",
            baseUrl, key, ncstDate, ncstTime, nx, ny);
        string fcstUrl = string.Format(CultureInfo.InvariantCulture,
            "{0}/getUltraSrtFcst?serviceKey={1}&numOfRows=60&pageNo=1&dataType=JSON&base_date={2}&base_time={3}&nx={4}&ny={5}",
            baseUrl, key, fcstDate, fcstTime, nx, ny);
        string vilUrl = string.Format(CultureInfo.InvariantCulture,
            "{0}/getVilageFcst?serviceKey={1}&numOfRows=1000&pageNo=1&dataType=JSON&base_date={2}&base_time={3}&nx={4}&ny={5}",
            baseUrl, key, vilDate, vilTime, nx, ny);

        var ser = new JavaScriptSerializer { MaxJsonLength = int.MaxValue };
        var ncstMap = ParseNcst(HttpGet(ncstUrl), ser);
        List<Dictionary<string, object>> hours = new List<Dictionary<string, object>>();
        List<Dictionary<string, object>> days = new List<Dictionary<string, object>>();
        var warnParts = new List<string>();

        try { hours = ParseHours(HttpGet(fcstUrl), ser, kst); }
        catch (Exception ex) { warnParts.Add("초단기예보: " + Trunc(ex.Message, 60)); }

        try { days = ParseVillageDays(HttpGet(vilUrl), ser, kst); }
        catch (Exception ex) { warnParts.Add("단기예보: " + Trunc(ex.Message, 60)); }

        bool midAvailable = false;
        string midMessage = null;
        List<Dictionary<string, object>> midDays = new List<Dictionary<string, object>>();
        try
        {
            midDays = TryMidDays(key, ser, kst, days);
            midAvailable = midDays != null && midDays.Count > 0;
            if (!midAvailable)
                midMessage = "중기예보는 공공데이터포털에서 MidFcstInfoService 활용신청 후 표시됩니다.";
        }
        catch (Exception ex)
        {
            midAvailable = false;
            midMessage = "중기예보 미연동: " + Trunc(ex.Message, 100);
        }

        if (midAvailable)
        {
            var existing = new HashSet<string>(days.Select(d => StrObj(d, "date")));
            foreach (var md in midDays)
            {
                string d = StrObj(md, "date");
                if (!string.IsNullOrEmpty(d) && !existing.Contains(d))
                {
                    days.Add(md);
                    existing.Add(d);
                }
            }
            days = days.OrderBy(d => StrObj(d, "date")).ToList();
        }

        double? t1h = ParseDouble(MapGet(ncstMap, "T1H"));
        double? reh = ParseDouble(MapGet(ncstMap, "REH"));
        double? wsd = ParseDouble(MapGet(ncstMap, "WSD"));
        double? vec = ParseDouble(MapGet(ncstMap, "VEC"));
        int pty = ParseInt(MapGet(ncstMap, "PTY"), 0);
        int sky = FindSky(hours);
        if (sky == 0 && days.Count > 0)
            sky = ParseInt(Convert.ToString(days[0].ContainsKey("skyCode") ? days[0]["skyCode"] : "0"), 0);
        string rn1 = FormatRain(MapGet(ncstMap, "RN1"));

        var result = new Dictionary<string, object>();
        result["success"] = true;
        result["message"] = warnParts.Count > 0 ? string.Join(" / ", warnParts.ToArray()) : null;
        result["location"] = location;
        result["nx"] = nx;
        result["ny"] = ny;
        result["baseDate"] = ncstDate;
        result["baseTime"] = ncstTime;
        result["observedAt"] = FormatObserved(ncstDate, ncstTime);
        result["temperatureC"] = t1h;
        result["humidityPct"] = reh;
        result["windSpeedMs"] = wsd;
        result["windDirDeg"] = vec;
        result["windDirText"] = To16(vec);
        result["rainfall1h"] = rn1;
        result["ptyCode"] = pty;
        result["ptyText"] = PtyLabel(pty);
        result["skyCode"] = sky;
        result["skyText"] = SkyLabel(sky);
        result["conditionText"] = Condition(pty, sky);
        result["iconKey"] = IconKey(pty, sky);
        result["iconClass"] = Icon(pty, sky);
        result["source"] = midAvailable
            ? "기상청 OpenAPI (초단기·단기·중기예보)"
            : "기상청 OpenAPI (초단기실황·초단기예보·단기예보)";
        result["fetchedAt"] = kst.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture);
        result["hours"] = hours;
        result["days"] = days;
        result["midAvailable"] = midAvailable;
        result["midMessage"] = midMessage;
        result["vilageBase"] = vilDate + vilTime;
        return ser.Serialize(result);
    }

    List<Dictionary<string, object>> ParseVillageDays(string json, JavaScriptSerializer ser, DateTime kst)
    {
        var root = ser.DeserializeObject(json) as Dictionary<string, object>;
        EnsureOk(root);
        var rows = new List<Dictionary<string, object>>();
        foreach (var item in Items(root))
        {
            rows.Add(new Dictionary<string, object> {
                { "category", Str(item, "category") },
                { "fcstDate", Str(item, "fcstDate") },
                { "fcstTime", Str(item, "fcstTime") },
                { "fcstValue", Str(item, "fcstValue") }
            });
        }

        var dates = rows.Select(r => StrObj(r, "fcstDate"))
            .Where(d => !string.IsNullOrEmpty(d) && d.Length == 8)
            .Distinct()
            .OrderBy(d => d)
            .ToList();

        string today = kst.ToString("yyyyMMdd", CultureInfo.InvariantCulture);
        var days = new List<Dictionary<string, object>>();
        foreach (var date in dates)
        {
            DateTime dt;
            if (!DateTime.TryParseExact(date, "yyyyMMdd", CultureInfo.InvariantCulture, DateTimeStyles.None, out dt))
                continue;

            double? tmn = ParseDouble(FirstCat(rows, "TMN", date));
            double? tmx = ParseDouble(FirstCat(rows, "TMX", date));
            var tmps = rows.Where(r => StrObj(r, "category") == "TMP" && StrObj(r, "fcstDate") == date)
                .Select(r => ParseDouble(StrObj(r, "fcstValue")))
                .Where(v => v.HasValue)
                .Select(v => v.Value)
                .ToList();
            if (!tmn.HasValue && tmps.Count > 0) tmn = tmps.Min();
            if (!tmx.HasValue && tmps.Count > 0) tmx = tmps.Max();

            string skyTime = "1200";
            string skyVal = FcstVal(rows, "SKY", date, skyTime);
            if (string.IsNullOrEmpty(skyVal)) skyVal = FirstCat(rows, "SKY", date);
            string ptyVal = FcstVal(rows, "PTY", date, skyTime);
            if (string.IsNullOrEmpty(ptyVal)) ptyVal = FirstCat(rows, "PTY", date);
            int sky = ParseInt(skyVal, 0);
            int pty = ParseInt(ptyVal, 0);

            int dayDiff = (int)(dt.Date - kst.Date).TotalDays;
            string label;
            if (dayDiff == 0) label = "오늘";
            else if (dayDiff == 1) label = "내일";
            else if (dayDiff == 2) label = "모레";
            else label = WeekdayKo(dt);

            double? display = tmx.HasValue ? tmx : (tmps.Count > 0 ? (double?)tmps.Average() : null);
            days.Add(new Dictionary<string, object> {
                { "label", label },
                { "date", date },
                { "weekday", WeekdayKo(dt) },
                { "dayOffset", dayDiff },
                { "minTemp", tmn.HasValue ? Math.Round(tmn.Value) : (object)null },
                { "maxTemp", tmx.HasValue ? Math.Round(tmx.Value) : (object)null },
                { "temperatureC", display.HasValue ? Math.Round(display.Value) : (object)null },
                { "skyCode", sky },
                { "ptyCode", pty },
                { "conditionText", Condition(pty, sky) },
                { "iconKey", IconKey(pty, sky) },
                { "iconClass", Icon(pty, sky) },
                { "source", "vilage" }
            });
        }
        return days;
    }

    List<Dictionary<string, object>> TryMidDays(string key, JavaScriptSerializer ser, DateTime kst, List<Dictionary<string, object>> villageDays)
    {
        string landReg = Cfg("KmaMidLandRegId", "11D10000");
        string tempReg = Cfg("KmaMidTempRegId", "11D10501");
        string tmFc = GetMidTmFc(kst);

        string midBase = "https://apis.data.go.kr/1360000/MidFcstInfoService";
        string landUrl = string.Format(CultureInfo.InvariantCulture,
            "{0}/getMidLandFcst?serviceKey={1}&numOfRows=10&pageNo=1&dataType=JSON&regId={2}&tmFc={3}",
            midBase, key, landReg, tmFc);
        string tempUrl = string.Format(CultureInfo.InvariantCulture,
            "{0}/getMidTa?serviceKey={1}&numOfRows=10&pageNo=1&dataType=JSON&regId={2}&tmFc={3}",
            midBase, key, tempReg, tmFc);

        string landJson, tempJson;
        try
        {
            landJson = HttpGet(landUrl);
            tempJson = HttpGet(tempUrl);
        }
        catch (WebException wex)
        {
            var http = wex.Response as HttpWebResponse;
            if (http != null && (int)http.StatusCode == 403)
                throw new Exception("403 Forbidden — MidFcstInfoService 활용신청 필요");
            throw new Exception(Trunc(wex.Message, 120));
        }

        var landRoot = ser.DeserializeObject(landJson) as Dictionary<string, object>;
        var tempRoot = ser.DeserializeObject(tempJson) as Dictionary<string, object>;
        EnsureOk(landRoot);
        EnsureOk(tempRoot);

        var landItem = Items(landRoot).FirstOrDefault();
        var tempItem = Items(tempRoot).FirstOrDefault();
        if (landItem == null && tempItem == null) return new List<Dictionary<string, object>>();

        // 중기: 발표일 기준 +3 ~ +10일 (wf3Am/wf3Pm, taMin3/taMax3 …)
        var mid = new List<Dictionary<string, object>>();
        for (int n = 3; n <= 10; n++)
        {
            DateTime dt = kst.Date.AddDays(n);
            string date = dt.ToString("yyyyMMdd", CultureInfo.InvariantCulture);
            double? tmin = ParseDouble(Str(tempItem, "taMin" + n));
            double? tmax = ParseDouble(Str(tempItem, "taMax" + n));
            string wfAm = Str(landItem, "wf" + n + "Am");
            string wfPm = Str(landItem, "wf" + n + "Pm");
            if (string.IsNullOrEmpty(wfAm)) wfAm = Str(landItem, "wf" + n);
            if (string.IsNullOrEmpty(wfPm)) wfPm = wfAm;
            if (!tmin.HasValue && !tmax.HasValue && string.IsNullOrEmpty(wfAm) && string.IsNullOrEmpty(wfPm))
                continue;

            string cond = !string.IsNullOrEmpty(wfPm) ? wfPm : wfAm;
            int sky, pty;
            MidConditionToCodes(cond, out sky, out pty);

            mid.Add(new Dictionary<string, object> {
                { "label", WeekdayKo(dt) },
                { "date", date },
                { "weekday", WeekdayKo(dt) },
                { "dayOffset", n },
                { "minTemp", tmin.HasValue ? Math.Round(tmin.Value) : (object)null },
                { "maxTemp", tmax.HasValue ? Math.Round(tmax.Value) : (object)null },
                { "temperatureC", tmax.HasValue ? Math.Round(tmax.Value) : (object)null },
                { "skyCode", sky },
                { "ptyCode", pty },
                { "conditionText", string.IsNullOrEmpty(cond) ? Condition(pty, sky) : cond },
                { "iconKey", IconKey(pty, sky) },
                { "iconClass", Icon(pty, sky) },
                { "source", "mid" }
            });
        }
        return mid;
    }

    void MidConditionToCodes(string text, out int sky, out int pty)
    {
        sky = 3; pty = 0;
        if (string.IsNullOrEmpty(text)) return;
        if (text.Contains("눈") || text.Contains("비") || text.Contains("소나기") || text.Contains("빗방울"))
        {
            pty = text.Contains("눈") && text.Contains("비") ? 2 : (text.Contains("눈") ? 3 : 1);
            sky = 4;
            return;
        }
        if (text.Contains("맑")) { sky = 1; return; }
        if (text.Contains("흐")) { sky = 4; return; }
        if (text.Contains("구름")) { sky = 3; return; }
    }

    string GetMidTmFc(DateTime kst)
    {
        // 06시·18시 발표. 약 30분 후 조회 안정.
        var t = kst;
        if (t.Hour < 6 || (t.Hour == 6 && t.Minute < 30))
            t = t.Date.AddDays(-1).AddHours(18);
        else if (t.Hour < 18 || (t.Hour == 18 && t.Minute < 30))
            t = t.Date.AddHours(6);
        else
            t = t.Date.AddHours(18);
        return t.ToString("yyyyMMddHH", CultureInfo.InvariantCulture) + "00";
    }

    string FirstCat(List<Dictionary<string, object>> rows, string cat, string date)
    {
        var hit = rows.FirstOrDefault(r => StrObj(r, "category") == cat && StrObj(r, "fcstDate") == date);
        return hit != null ? StrObj(hit, "fcstValue") : null;
    }

    string WeekdayKo(DateTime dt)
    {
        string[] names = { "일", "월", "화", "수", "목", "금", "토" };
        return names[(int)dt.DayOfWeek];
    }

    Dictionary<string, string> ParseNcst(string json, JavaScriptSerializer ser)
    {
        var root = ser.DeserializeObject(json) as Dictionary<string, object>;
        EnsureOk(root);
        var map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (var item in Items(root))
        {
            string cat = Str(item, "category");
            if (!string.IsNullOrEmpty(cat)) map[cat] = Str(item, "obsrValue");
        }
        return map;
    }

    List<Dictionary<string, object>> ParseHours(string json, JavaScriptSerializer ser, DateTime kst)
    {
        var root = ser.DeserializeObject(json) as Dictionary<string, object>;
        EnsureOk(root);
        var rows = new List<Dictionary<string, object>>();
        foreach (var item in Items(root))
        {
            rows.Add(new Dictionary<string, object> {
                { "category", Str(item, "category") },
                { "fcstDate", Str(item, "fcstDate") },
                { "fcstTime", Str(item, "fcstTime") },
                { "fcstValue", Str(item, "fcstValue") }
            });
        }

        var slots = rows
            .Where(r => !string.IsNullOrEmpty(StrObj(r, "fcstDate")) && !string.IsNullOrEmpty(StrObj(r, "fcstTime")))
            .Select(r => StrObj(r, "fcstDate") + StrObj(r, "fcstTime"))
            .Distinct()
            .OrderBy(s => s)
            .ToList();

        string nowKey = kst.ToString("yyyyMMddHHmm", CultureInfo.InvariantCulture);
        var upcoming = slots.Where(s => string.CompareOrdinal(s, nowKey) >= 0).Take(6).ToList();
        if (upcoming.Count == 0) upcoming = slots.Take(6).ToList();

        var hours = new List<Dictionary<string, object>>();
        foreach (var key in upcoming)
        {
            string date = key.Substring(0, 8);
            string time = key.Substring(8, 4);
            int pty = ParseInt(FcstVal(rows, "PTY", date, time), 0);
            int sky = ParseInt(FcstVal(rows, "SKY", date, time), 0);
            hours.Add(new Dictionary<string, object> {
                { "timeLabel", time.Substring(0, 2) + "시" },
                { "temperatureC", ParseDouble(FcstVal(rows, "T1H", date, time)) },
                { "skyCode", sky },
                { "ptyCode", pty },
                { "popPct", ParseDouble(FcstVal(rows, "POP", date, time)) },
                { "conditionText", Condition(pty, sky) },
                { "iconKey", IconKey(pty, sky) },
                { "iconClass", Icon(pty, sky) }
            });
        }
        return hours;
    }

    string FcstVal(List<Dictionary<string, object>> rows, string cat, string date, string time)
    {
        var hit = rows.FirstOrDefault(r =>
            StrObj(r, "category") == cat && StrObj(r, "fcstDate") == date && StrObj(r, "fcstTime") == time);
        return hit != null ? StrObj(hit, "fcstValue") : null;
    }

    int FindSky(List<Dictionary<string, object>> hours)
    {
        if (hours == null || hours.Count == 0) return 0;
        object v;
        if (hours[0].TryGetValue("skyCode", out v) && v != null) return Convert.ToInt32(v);
        return 0;
    }

    void EnsureOk(Dictionary<string, object> root)
    {
        if (root == null) throw new Exception("응답 파싱 실패");
        var resp = root.ContainsKey("response") ? root["response"] as Dictionary<string, object> : null;
        if (resp == null) throw new Exception("response 없음");
        var header = resp.ContainsKey("header") ? resp["header"] as Dictionary<string, object> : null;
        if (header == null) throw new Exception("header 없음");
        string code = Str(header, "resultCode");
        string msg = Str(header, "resultMsg");
        if (code != "00" && code != "0")
            throw new Exception(string.IsNullOrEmpty(msg) ? ("API 오류 " + code) : msg);
    }

    IEnumerable<Dictionary<string, object>> Items(Dictionary<string, object> root)
    {
        var resp = root["response"] as Dictionary<string, object>;
        if (resp == null) yield break;
        var body = resp.ContainsKey("body") ? resp["body"] as Dictionary<string, object> : null;
        if (body == null) yield break;
        var items = body.ContainsKey("items") ? body["items"] as Dictionary<string, object> : null;
        if (items == null || !items.ContainsKey("item") || items["item"] == null) yield break;
        var arr = items["item"] as object[];
        if (arr != null)
        {
            foreach (var o in arr)
            {
                var d = o as Dictionary<string, object>;
                if (d != null) yield return d;
            }
            yield break;
        }
        var single = items["item"] as Dictionary<string, object>;
        if (single != null) yield return single;
    }

    string HttpGet(string url)
    {
        var req = (HttpWebRequest)WebRequest.Create(url);
        req.Method = "GET";
        req.Timeout = 18000;
        req.Accept = "application/json";
        try
        {
            using (var res = (HttpWebResponse)req.GetResponse())
            using (var sr = new StreamReader(res.GetResponseStream()))
                return sr.ReadToEnd();
        }
        catch (WebException wex)
        {
            var http = wex.Response as HttpWebResponse;
            if (http != null)
            {
                using (var sr = new StreamReader(http.GetResponseStream()))
                {
                    string body = sr.ReadToEnd();
                    if ((int)http.StatusCode == 403)
                        throw new WebException("403 Forbidden", wex, wex.Status, wex.Response);
                    if (!string.IsNullOrEmpty(body) && body.Length < 400)
                        throw new Exception(((int)http.StatusCode) + " " + Trunc(body, 160));
                }
            }
            throw;
        }
    }

    void GetNcstBase(DateTime kst, out string baseDate, out string baseTime)
    {
        var t = kst;
        if (t.Minute < 10) t = t.AddHours(-1);
        baseDate = t.ToString("yyyyMMdd", CultureInfo.InvariantCulture);
        baseTime = t.ToString("HH00", CultureInfo.InvariantCulture);
    }

    void GetFcstBase(DateTime kst, out string baseDate, out string baseTime)
    {
        var t = kst;
        if (t.Minute < 45) t = t.AddHours(-1);
        baseDate = t.ToString("yyyyMMdd", CultureInfo.InvariantCulture);
        baseTime = t.ToString("HH30", CultureInfo.InvariantCulture);
    }

    void GetVilageBase(DateTime kst, out string baseDate, out string baseTime)
    {
        // 0200,0500,0800,1100,1400,1700,2000,2300 — 발표 후 약 10분
        var t = kst.AddMinutes(-10);
        int[] bases = { 2, 5, 8, 11, 14, 17, 20, 23 };
        int hour = t.Hour;
        int chosen = -1;
        for (int i = bases.Length - 1; i >= 0; i--)
        {
            if (hour >= bases[i]) { chosen = bases[i]; break; }
        }
        if (chosen < 0)
        {
            t = t.Date.AddDays(-1);
            chosen = 23;
        }
        else
        {
            t = t.Date;
        }
        baseDate = t.ToString("yyyyMMdd", CultureInfo.InvariantCulture);
        baseTime = chosen.ToString("00", CultureInfo.InvariantCulture) + "00";
    }

    string Cfg(string key, string fallback)
    {
        string v = ConfigurationManager.AppSettings[key];
        return string.IsNullOrWhiteSpace(v) ? fallback : v.Trim();
    }

    string MapGet(Dictionary<string, string> map, string key)
    {
        string v;
        return map != null && map.TryGetValue(key, out v) ? v : null;
    }

    string Str(Dictionary<string, object> d, string key)
    {
        if (d == null || !d.ContainsKey(key) || d[key] == null) return "";
        return Convert.ToString(d[key], CultureInfo.InvariantCulture) ?? "";
    }

    string StrObj(Dictionary<string, object> d, string key)
    {
        object o;
        if (d == null || !d.TryGetValue(key, out o) || o == null) return "";
        return Convert.ToString(o, CultureInfo.InvariantCulture) ?? "";
    }

    double? ParseDouble(string s)
    {
        if (string.IsNullOrWhiteSpace(s)) return null;
        double d;
        if (double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out d)) return d;
        return null;
    }

    int ParseInt(string s, int fallback)
    {
        int n;
        return int.TryParse(s, NumberStyles.Integer, CultureInfo.InvariantCulture, out n) ? n : fallback;
    }

    string FormatRain(string rn1)
    {
        if (string.IsNullOrWhiteSpace(rn1) || rn1 == "0" || rn1 == "0.0" || rn1 == "-" || rn1 == "강수없음")
            return "강수없음";
        double d;
        if (double.TryParse(rn1, NumberStyles.Float, CultureInfo.InvariantCulture, out d))
            return d.ToString("0.#", CultureInfo.InvariantCulture) + "mm";
        return rn1;
    }

    string FormatObserved(string date, string time)
    {
        if (string.IsNullOrEmpty(date) || date.Length < 8 || string.IsNullOrEmpty(time) || time.Length < 4) return "";
        return date.Substring(0, 4) + "." + date.Substring(4, 2) + "." + date.Substring(6, 2)
            + " " + time.Substring(0, 2) + ":" + time.Substring(2, 2) + " 발표";
    }

    string PtyLabel(int pty)
    {
        switch (pty)
        {
            case 0: return "없음";
            case 1: return "비";
            case 2: return "비/눈";
            case 3: return "눈";
            case 4: return "소나기";
            case 5: return "빗방울";
            case 6: return "빗방울눈날림";
            case 7: return "눈날림";
            default: return "기타";
        }
    }

    string SkyLabel(int sky)
    {
        switch (sky)
        {
            case 1: return "맑음";
            case 3: return "구름많음";
            case 4: return "흐림";
            default: return "—";
        }
    }

    string Condition(int pty, int sky)
    {
        if (pty > 0) return PtyLabel(pty);
        if (sky > 0) return SkyLabel(sky);
        return "관측중";
    }

    string IconKey(int pty, int sky)
    {
        if (pty == 3 || pty == 7) return "snow";
        if (pty == 2 || pty == 6) return "sleet";
        if (pty == 4) return "rain";
        if (pty > 0) return "rain";
        if (sky == 4) return "cloudy";
        if (sky == 3) return "partly";
        return "sunny";
    }

    string Icon(int pty, int sky)
    {
        switch (IconKey(pty, sky))
        {
            case "snow": return "fas fa-snowflake";
            case "sleet": return "fas fa-cloud-meatball";
            case "rain": return "fas fa-cloud-showers-heavy";
            case "cloudy": return "fas fa-cloud";
            case "partly": return "fas fa-cloud-sun";
            default: return "fas fa-sun";
        }
    }

    string To16(double? deg)
    {
        if (!deg.HasValue) return "—";
        string[] ko = { "북", "북북동", "북동", "동북동", "동", "동남동", "남동", "남남동", "남", "남남서", "남서", "서남서", "서", "서북서", "북서", "북북서" };
        string[] en = { "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW" };
        int i = (int)((deg.Value + 22.5 * 0.5) / 22.5);
        if (i < 0) i = 0;
        i = i % 16;
        return ko[i] + " (" + en[i] + ")";
    }

    string Trunc(string s, int n)
    {
        if (string.IsNullOrEmpty(s)) return "";
        return s.Length <= n ? s : s.Substring(0, n);
    }
</script>

"""Makes the example: a made-up year of exports and photos, put in order by the life archive importer itself.

    python3 lab/make_year.py IMPORTER_PROGRAM [FOLDER]

IMPORTER_PROGRAM is the built life archive importer. FOLDER is a new vault; without it examples/Made-up vault is made anew.
Nobody in it exists: Nam Ví Dụ, Lan Ví Dụ, Minh Mẫu, Thu Mẫu. Needs Pillow.
"""
import concurrent.futures
import datetime
import json
import os
import random
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
import uuid
import zipfile

import scenes

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPACE = uuid.UUID(int=11)
ZONE = datetime.timezone(datetime.timedelta(hours=7))


def at(day, minutes=0):
    return datetime.datetime.fromisoformat(day).replace(tzinfo=ZONE) + datetime.timedelta(minutes=minutes)


def broken(v):
    """Facebook writes every byte of a text as a character of its own."""
    if isinstance(v, str):
        return v.encode().decode("latin-1")
    if isinstance(v, list):
        return [broken(x) for x in v]
    return {k: broken(x) for k, x in v.items()} if isinstance(v, dict) else v


CHATS = """2026-01-08 21:10|Mục tiêu năm 2026|Giúp mình viết ba mục tiêu cho năm nay: đọc sách, tập guitar, làm một con robot.|4
2026-01-19 20:00|Reading list for the winter break|Suggest five short books about engineering for someone who reads slowly.|2
2026-02-11 09:30|Gói bánh chưng cho 10 người|Tính giúp mình lượng gạo, đậu và thịt để gói 12 cái bánh chưng.|3
2026-03-03 22:15|Op-amp comparator with hysteresis|My comparator output flickers near the threshold. How do I add hysteresis?|6
2026-03-21 14:40|Kế hoạch tham quan nhà máy|Lớp mình đi tham quan nhà máy, nên hỏi kỹ sư những câu gì?|2
2026-04-12 19:05|Choosing a motor for a small robot|N20 or TT motor for a robot of 400 grams that has to go 1 m/s?|8
2026-04-26 08:20|Đạp xe quanh hồ|Đường vòng quanh hồ khoảng 17 km, mang theo gì cho hai tiếng?|2
2026-05-10 23:30|Why does my line sensor drift in sunlight|The readings of my line sensor change when the sun comes in.|10
2026-05-28 18:00|Đọc datasheet của cảm biến|Trong datasheet, dòng "typical" khác "maximum" thế nào?|4
2026-06-15 07:45|Study plan for control theory|Make a ten day plan for my control theory exam with old papers.|6
2026-06-29 10:10|Tính tổn hao dây dẫn|Dây 1,5 mm² dài 30 m chịu dòng 10 A thì sụt áp bao nhiêu?|4
2026-07-17 20:30|Packing list for the mountains|Three days in the mountains in July, one small backpack. What do I take?|2
2026-08-08 21:00|Fish feeder with a servo|I want a servo to turn a small drum that drops fish food twice a day.|12
2026-08-22 16:10|Lời cảm ơn cho nhóm|Viết giúp mình một lời cảm ơn ngắn cho nhóm đồ án.|2
2026-09-14 20:10|Tuning the PID loop of a line follower|My robot swings from side to side on straight parts. Where do I start?|14
2026-09-30 22:05|Mạch cầu ba pha|Vì sao cần điện trở phanh khi động cơ giảm tốc?|4
2026-10-09 21:20|Barre chords without pain|My hand hurts after five minutes of F major. What am I doing wrong?|4
2026-10-25 15:00|First PCB in KiCad|Which design rules should a beginner set before drawing a two layer board?|10
2026-11-09 23:10|ESP32 counts every edge twice|My ESP32 counts every edge of the wheel sensor twice. The interrupt is on CHANGE.|4
2026-11-22 09:00|Đồng hồ LED chạy chậm|Đồng hồ của mình chậm 4 phút mỗi ngày, có phải do thạch anh không?|6
2026-12-06 19:30|Song ideas for the guitar|Give me a chord row in E minor for a slow song.|4
2026-12-19 21:45|Nhìn lại một năm|Hỏi mình mười câu để nhìn lại năm 2026.|8"""

SMALL = ["Đổi đơn vị áp suất|1 bar bằng bao nhiêu kPa?", "Colour code of a resistor|Brown, black, orange, gold: which value?", "Dịch một câu|Dịch câu này sang tiếng Việt: measure twice, cut once.",
         "Unit check|Is 1 kWh the same as 3.6 MJ?", "Định luật Ohm|Điện trở 220 ohm ở 5 V thì dòng bao nhiêu?", "A better word for good|I use good too often in essays."]

POSTS = """2026-01-01 08:00|Năm mới, sổ mới. Năm nay sẽ làm xong một thứ trước khi bắt đầu thứ tiếp theo.
2026-02-16 21:30|Nồi bánh chưng đầu tiên tự canh. Thức đến 3 giờ sáng, bánh hơi mặn nhưng không ai chê.
2026-04-26 18:20|17 km quanh hồ, gió ngược cả đi lẫn về.
2026-06-20 17:00|Thi xong! Hai tuần tới chỉ có mỏ hàn và cây đàn.
2026-07-30 20:10|Ba ngày không có mạng, và không nhớ mạng một chút nào.
2026-09-05 08:00|Học kỳ mới. Mục tiêu: học đều mỗi ngày, không để đến tuần cuối.
2026-11-29 18:30|Robot của nhóm chạy hết đường đua rồi! 41 giây, không trượt lần nào."""

# scene, day and time, standing upright
OWN = """desk|2026-01-04 10:12|
city|2026-01-24 19:40|
cup|2026-02-02 08:15|
rain|2026-02-15 22:31|tall
board|2026-03-05 23:02|
desk|2026-03-22 09:20|tall
lake|2026-04-26 07:05|
lake|2026-04-26 07:48|tall
track|2026-05-09 17:33|
board|2026-05-11 00:12|tall
cup|2026-06-13 06:50|
sea|2026-07-05 05:41|
mountains|2026-07-28 05:22|
terraces|2026-07-28 16:47|
mountains|2026-07-29 05:35|tall
terraces|2026-07-29 10:02|
lake|2026-07-30 17:55|
board|2026-08-09 21:14|
guitar|2026-08-30 20:20|tall
track|2026-09-16 21:40|
city|2026-10-11 19:03|tall
guitar|2026-10-12 21:30|
board|2026-10-31 15:26|
track|2026-11-28 14:05|
rain|2026-11-14 18:12|
city|2026-12-24 20:44|
desk|2026-12-27 11:00|"""
# scene, time, who sent it (1 is Lan, 2 the group), in which conversation
SENT = """terraces|2026-07-29 21:10|Lan Ví Dụ|lan
sea|2026-07-06 09:00|Nam Ví Dụ|lan
track|2026-11-28 16:20|Minh Mẫu|group
track|2026-11-29 09:15|Thu Mẫu|group"""


def exports(folder):
    rnd = random.Random(5)
    claude, gpt = [], []
    rows = [line.split("|") for line in CHATS.split("\n")]
    for n, line in enumerate(SMALL * 3):
        title, said = line.split("|")
        month = 1 + n * 7 % 12
        rows.append([f"2026-{month:02}-{rnd.randrange(1, 28):02} {rnd.randrange(8, 23):02}:{rnd.randrange(0, 60, 5):02}", title, said, "2"])
    for n, (day, title, said, count) in enumerate(rows):
        turns = [said] + ["(a made-up answer) Start small, change one thing at a time, and write the result down." if i % 2 else "Thanks, and the next step?" for i in range(1, int(count))]
        if n % 4 == 3:
            root, nodes = "root", {"root": {"id": "root", "message": None, "parent": None, "children": []}}
            for i, text in enumerate(turns):
                me = str(uuid.uuid5(SPACE, title + day + str(i)))
                nodes[root]["children"].append(me)
                nodes[me] = {"id": me, "parent": root, "children": [], "message": {
                    "id": me, "author": {"role": "assistant" if i % 2 else "user", "metadata": {}}, "create_time": at(day, 3 * i).timestamp(),
                    "content": {"content_type": "text", "parts": [text]}, "status": "finished_successfully", "weight": 1.0, "metadata": {}, "recipient": "all"}}
                root = me
            ident = str(uuid.uuid5(SPACE, title + day))
            gpt.append({"title": title, "create_time": at(day).timestamp(), "update_time": at(day, 60).timestamp(), "mapping": nodes, "moderation_results": [],
                        "current_node": root, "conversation_id": ident, "id": ident, "is_archived": False})
            continue
        chat, before, messages = str(uuid.uuid5(SPACE, title + day)), "00000000-0000-4000-8000-000000000000", []
        for i, text in enumerate(turns):
            when = at(day, 2 * i).astimezone(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000000Z")
            me = str(uuid.uuid5(SPACE, chat + str(i)))
            messages.append({"uuid": me, "text": text, "content": [{"type": "text", "text": text}], "sender": "assistant" if i % 2 else "human",
                             "created_at": when, "updated_at": when, "attachments": [], "files": [], "parent_message_uuid": before})
            before = me
        claude.append({"uuid": chat, "name": title, "summary": "", "created_at": messages[0]["created_at"], "updated_at": messages[-1]["created_at"],
                       "account": {"uuid": str(uuid.uuid5(SPACE, "me"))}, "project_uuid": None, "chat_messages": messages})
    save(folder, "claude export.zip", {"conversations.json": claude, "projects.json": [], "users.json": [{"uuid": str(uuid.uuid5(SPACE, "me")), "full_name": "Example Person", "email_address": "person@example.com"}]})
    save(folder, "chatgpt export.zip", {"conversations.json": gpt, "user.json": {"id": "user-example", "email": "person@example.com"}, "message_feedback.json": []})


def facebook(folder, pictures):
    box, files, sent = "your_facebook_activity/messages/", {}, {"lan": [], "group": []}
    for n, line in enumerate(SENT.split("\n")):
        _, when, who, where = line.split("|")
        inside = {"lan": "lanvidu_1234567890", "group": "nhomdoanrobot_7000000000001"}[where]
        uri = f"{box}inbox/{inside}/photos/{480000001 + n}_n.jpg"
        files[uri] = pictures[line]
        sent[where].append({"sender_name": who, "timestamp_ms": int(at(when).timestamp() * 1000), "photos": [{"uri": uri, "creation_timestamp": int(at(when).timestamp())}]})
    rnd = random.Random(6)
    talk = {"lan": (["Lan Ví Dụ", "Nam Ví Dụ"], ["Tối nay tập đàn không?", "Có, 8 giờ nhé.", "Bài mới khó quá.", "Tập chậm lại thôi."]),
            "group": (["Minh Mẫu", "Thu Mẫu", "Nam Ví Dụ"], ["Mai họp nhóm lúc mấy giờ?", "9 giờ ở thư viện.", "Mình đã thay bánh xe.", "Chạy thử được 3 vòng rồi."])}
    for where, (people, lines) in talk.items():
        first = datetime.date(2026, 1, 5) if where == "lan" else datetime.date(2026, 3, 2)
        for d in range(0, (datetime.date(2026, 12, 20) - first).days, 4 if where == "lan" else 9):
            day = str(first + datetime.timedelta(days=d))
            for i in range(rnd.randrange(2, 7)):
                sent[where].append({"sender_name": people[i % len(people)], "timestamp_ms": int(at(day + " 19:00", 3 * i + rnd.randrange(3)).timestamp() * 1000), "content": lines[(d + i) % len(lines)]})
    titles = {"lan": ("lanvidu_1234567890", "Lan Ví Dụ"), "group": ("nhomdoanrobot_7000000000001", "Nhóm đồ án robot")}
    for where, (inside, title) in titles.items():
        files[f"{box}inbox/{inside}/message_1.json"] = broken({
            "participants": [{"name": p} for p in talk[where][0]], "messages": sorted(sent[where], key=lambda m: -m["timestamp_ms"]), "title": title,
            "is_still_participant": True, "thread_path": "inbox/" + inside, "magic_words": []})
    files["your_facebook_activity/posts/your_posts__check_ins__photos_and_videos_1.json"] = broken([
        {"timestamp": int(at(line.split("|")[0]).timestamp()), "data": [{"post": line.split("|")[1]}]} for line in POSTS.split("\n")])
    save(folder, "facebook export.zip", files)


def save(folder, name, files):
    with zipfile.ZipFile(os.path.join(folder, name), "w", zipfile.ZIP_DEFLATED) as z:
        for path, data in files.items():
            z.writestr(zipfile.ZipInfo(path, (2026, 12, 30, 12, 0, 0)), data if isinstance(data, bytes) else json.dumps(data, ensure_ascii=False), zipfile.ZIP_DEFLATED)


PROJECTS = {
    "Robot dò line": ("building", "2026-04-10", "2026-12-20", "Xe nhỏ tự chạy theo vạch đen, làm cùng nhóm đồ án. Mục tiêu là chạy hết đường đua mà không trượt.", """2026-04-18: Chọn động cơ N20, nhẹ hơn TT và đủ nhanh.
2026-05-11: Che cảm biến bằng một miếng nhựa đen, số đo không còn đổi theo nắng.
2026-09-16: P = 0.5 và D = 0.04, xe hết lắc trên đoạn thẳng.
2026-11-09: Ngắt chỉ đếm ở cạnh lên (RISING), quãng đường hết bị nhân đôi.
2026-11-28: Chạy hết đường đua lần đầu, 41 giây."""),
    "Fish feeder": ("done", "2026-08-08", "2026-10-02", "A small drum on a servo that feeds the fish twice a day while nobody is home.", """2026-08-09: One turn of the drum gives 0.3 g, which is enough for one feeding.
2026-08-23: Moved the clock to a DS3231, because the first one lost four minutes a day.
2026-10-02: Ran for three weeks without help. Finished."""),
    "Đồng hồ LED": ("building", "2026-10-20", "2026-12-12", "Đồng hồ treo tường với 60 đèn LED, mạch in tự vẽ lần đầu bằng KiCad.", """2026-10-31: Đặt mạch in đầu tiên, hai lớp, 80 x 80 mm.
2026-11-22: Đổi thạch anh, đồng hồ hết chạy chậm.
2026-12-12: Vỏ gỗ đã xong, còn thiếu mặt kính."""),
    "Kệ sách gấp gọn": ("idea", "2025-08-20", "2025-11-11", "Một cái kệ gấp lại được cho phòng nhỏ.", "2025-09-04: Vẽ thử hai kiểu bản lề."),
}

SHOWN = {"Robot dò line": ("track", "robot"), "Đồng hồ LED": ("board", "clock")}  # these two notes show a photo


def projects(vault):
    os.makedirs(os.path.join(vault, "wiki", "projects"))
    for name, (status, made, touched, about, lines) in PROJECTS.items():
        lines = "\n".join("- " + line for line in lines.split("\n"))
        if name in SHOWN:
            scene, seed = SHOWN[name]
            os.makedirs(os.path.join(vault, "attachments"), exist_ok=True)
            data = scenes.photo(getattr(scenes, scene), seed)
            with open(os.path.join(vault, "attachments", name + ".jpg"), "wb") as f:
                f.write(data)
            lines += f"\n\n![[{name}.jpg]]"
        with open(os.path.join(vault, "wiki", "projects", name + ".md"), "w", encoding="utf-8", newline="\n") as f:
            f.write(f"---\ntags: [project]\nstatus: {status}\ncreated: {made}\nupdated: {touched}\n---\n# {name}\n\n## Current status\n\nUpdated: {touched}\n\n{about}\n\n## Decisions\n\n{lines}\n")


NOTES = {"2026-07": "Ba ngày trên núi. Sáng nào cũng dậy trước mặt trời, tối nào cũng ngủ trước mười giờ.\n\nMang ít đồ hơn lần sau, và mang thêm tất.",
         "2026-11": "Tháng của con robot. Cả nhóm ngồi dưới sàn thư viện, nhìn một chiếc xe nhỏ chạy hết vòng và không ai nói gì trong hai giây."}


def importer(program, work, vault):
    """Runs the importer the way a person does: look, plan, import."""
    data = os.path.join(work, "data")
    shutil.copytree(os.path.join(work, "exports"), os.path.join(data, "Put exports here"))
    run = subprocess.Popen([program, "-no-window", "-port", "8137", "-data", data], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env={**os.environ, "TZ": "Asia/Ho_Chi_Minh"})

    def ask(path, body=None):
        q = urllib.request.Request("http://127.0.0.1:8137" + path, headers={"X-Importer": "1"}, data=body and json.dumps(body).encode())
        try:
            with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(q, timeout=120) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            sys.exit(f"The importer said no to {path}: {e.read().decode()}")

    try:
        for _ in range(50):
            try:
                state = ask("/api/state")
                break
            except OSError:
                time.sleep(.2)
        else:
            sys.exit("The importer did not start.")
        want = {**state["Settings"], "Mode": "vault", "Vault": vault, "Photos": os.path.join(work, "photos"), "CopyPhotos": True, "Me": "Nam Ví Dụ"}
        ask("/api/look", want)
        return ask("/api/import", {"Number": ask("/api/plan", want)["Number"]})
    finally:
        run.terminate()
        run.wait()


def one(line):
    kind, when, *more = line.split("|")
    size = (2000, 1333)
    if line in SENT.split("\n"):  # Facebook makes photos small and takes their date out
        return scenes.photo(getattr(scenes, kind), when, size=(960, 640))
    return scenes.photo(getattr(scenes, kind), when, taken=when.replace("-", ":") + ":08", tall=more[0] == "tall", size=size)


def main(program, vault=None):
    example = vault is None
    vault = os.path.abspath(vault or os.path.join(HERE, "examples", "Made-up vault"))
    if example:
        shutil.rmtree(vault, ignore_errors=True)
    with tempfile.TemporaryDirectory() as work, concurrent.futures.ProcessPoolExecutor() as pool:
        lines = OWN.split("\n") + SENT.split("\n")
        pictures = dict(zip(lines, pool.map(one, lines)))
        os.makedirs(os.path.join(work, "exports"))
        os.makedirs(os.path.join(work, "photos"))
        for line in OWN.split("\n"):
            when = line.split("|")[1]
            with open(os.path.join(work, "photos", "IMG_" + when.replace("-", "").replace(" ", "_").replace(":", "") + "08.jpg"), "wb") as f:
                f.write(pictures[line])
        exports(os.path.join(work, "exports"))
        facebook(os.path.join(work, "exports"), pictures)
        os.makedirs(os.path.join(vault, ".obsidian"))
        with open(os.path.join(vault, ".obsidian", "app.json"), "w") as f:
            f.write("{}")
        projects(vault)
        print(importer(os.path.abspath(program), work, vault))
    for month, text in NOTES.items():  # what the person wrote by hand below the line of the importer
        with open(os.path.join(vault, "Life archive", "Months", f"Archive {month}.md"), "a", encoding="utf-8", newline="\n") as f:
            f.write("\n" + text + "\n")


if __name__ == "__main__":
    main(*sys.argv[1:])

// The words that are printed in the book, in both languages.
export const WORDS = {
  en: {
    months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    short: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    letter: ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"],
    day: d => `${+d.slice(8)} ${WORDS.en.short[d.slice(5, 7) - 1]}`,
    title: "The year", numbers: "In numbers", project: "Project", closing: "What stays",
    started: "Started", state: { building: "In progress", active: "In progress", done: "Finished", idea: "Idea", paused: "Paused", finished: "Finished" },
    tiles: { chats: ["conversation with an AI", "conversations with an AI"], days: ["day with a question", "days with a question"], photos: ["photo", "photos"], posts: ["post", "posts"],
      messages: ["message with friends", "messages with friends"], projects: ["project", "projects"], steps: ["step written down", "steps written down"] },
    charts: { photos: "Photos in each month", chats: "Conversations in each month", topics: "What the questions were about" },
    made: (n, y) => `This book was put together from notes and photos of ${y}. Every page was looked at and approved before it was printed.`,
  },
  vi: {
    months: ["Tháng Một", "Tháng Hai", "Tháng Ba", "Tháng Tư", "Tháng Năm", "Tháng Sáu", "Tháng Bảy", "Tháng Tám", "Tháng Chín", "Tháng Mười", "Tháng Mười Một", "Tháng Mười Hai"],
    short: Array.from({ length: 12 }, (_, i) => `Th ${i + 1}`),
    letter: Array.from({ length: 12 }, (_, i) => `${i + 1}`),
    day: d => `${+d.slice(8)}/${+d.slice(5, 7)}`,
    title: "Một năm", numbers: "Những con số", project: "Dự án", closing: "Điều còn lại",
    started: "Bắt đầu", state: { building: "Đang làm", active: "Đang làm", done: "Đã xong", idea: "Ý tưởng", paused: "Tạm dừng", finished: "Đã xong" },
    tiles: { chats: ["cuộc trò chuyện với AI", "cuộc trò chuyện với AI"], days: ["ngày có câu hỏi", "ngày có câu hỏi"], photos: ["tấm ảnh", "tấm ảnh"], posts: ["bài viết", "bài viết"],
      messages: ["tin nhắn với bạn bè", "tin nhắn với bạn bè"], projects: ["dự án", "dự án"], steps: ["bước đã ghi lại", "bước đã ghi lại"] },
    topics: { Programming: "Lập trình", Electronics: "Điện tử", Automation: "Tự động hóa", Mechanics: "Cơ khí", Maths: "Toán", Study: "Học tập", English: "Tiếng Anh", Teaching: "Dạy học", Notes: "Ghi chép", Computers: "Máy tính",
      Phones: "Điện thoại", Music: "Âm nhạc", Games: "Trò chơi", "Films and books": "Phim và sách", "Video and pictures": "Video và ảnh", Writing: "Viết", Work: "Công việc", Money: "Tiền", Health: "Sức khỏe", Fitness: "Thể dục", Food: "Ăn uống", Travel: "Du lịch", Home: "Nhà cửa" },
    charts: { photos: "Số ảnh mỗi tháng", chats: "Số cuộc trò chuyện mỗi tháng", topics: "Đã hỏi về những gì" },
    made: (n, y) => `Cuốn sách này được ghép từ ghi chép và ảnh của năm ${y}. Trang nào cũng đã được xem và đồng ý trước khi in.`,
  },
};
export const COLOURS = { green: "#2f5d50", blue: "#2c4f73", red: "#8a3b2e", ochre: "#8a6420" };
export const SIZES = { A5: [148, 210, 1], A4: [210, 297, 1.4], square: [210, 210, 1.25] };
export const BLEED = 3;

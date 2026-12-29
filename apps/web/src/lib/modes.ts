/** Poster copy for each mode. Whether a mode is open comes from the API, not from here. */
export const POSTERS: Record<string, { hindi: string; line: string; about: string; icon: string; color: string; ink: string }> = {
  daily: { hindi: "रोज़ का शो", line: "10 sawaal, 30 second, ek mauka", about: "Poore desh ke liye wahi 10 sawaal. Har din raat 12 baje naya show.", icon: "tv", color: "#FFCF48", ink: "#21172B" },
  gameshow: { hindi: "बड़ा मंच", line: "Bada manch, badi padvi", about: "Bade stage wala khel. Har sahi jawab seedhi par upar le jaata hai. Galat jawab par zero, par kamaye hue points tumhare hi rehte hain.", icon: "throne", color: "#33244A", ink: "#FFCF48" },
  adda: { hindi: "दोस्तों के साथ", line: "Room banao, code bhejo", about: "Private room, sabke liye ek hi ghadi, aur Eklauta round jahan same jawab par kisi ko kuch nahi milta.", icon: "chairs", color: "#FF9BC5", ink: "#21172B" },
  muqabla: { hindi: "महा मुक़ाबला", line: "Ajnabi khiladi, asli takkar", about: "Live opponents ke saath tez rounds. Jo sabse hatke, wahi aage.", icon: "bolt", color: "#D4F66B", ink: "#21172B" },
  campus: { hindi: "कॉलेज बनाम कॉलेज", line: "Apne college ka naam roshan karo", about: "Tumhare points tumhare college ke khaate mein. Har hafte naya champion campus.", icon: "college", color: "#BBA0FF", ink: "#21172B" },
  practice: { hindi: "टाइमपास", line: "Na ghadi ka darr, na streak ka", about: "Jitna mann kare utna khelo. Leaderboard par koi asar nahi.", icon: "loop", color: "#FF8B3D", ink: "#21172B" },
};

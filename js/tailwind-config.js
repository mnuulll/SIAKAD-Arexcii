tailwind.config = {
    theme: {
        extend: {
            fontFamily: {
                sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
                display: ['Outfit', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif']
            },
            colors: {
                primary: {
                    50: '#f2f8ff', 100: '#d1e4ff', 200: '#a4c9f7', 300: '#77aeea', 400: '#4a93d8',
                    500: '#1f78bf', 600: '#0061a4', 700: '#004d83', 800: '#003a64', 900: '#00294a'
                }
            }
        }
    }
}

// Memuat animasi tema (js/animasi.js) tanpa perlu mengubah index.html
(function () {
    var s = document.createElement('script');
    s.src = 'js/animasi.js';
    s.defer = true;
    document.head.appendChild(s);
})();

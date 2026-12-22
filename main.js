(() => {
  const html = document.documentElement;
  const gerak = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
  const pointerHalus = window.matchMedia('(pointer: fine)').matches;
  const adaIO = 'IntersectionObserver' in window;
  const batas = (n, min, max) => Math.min(max, Math.max(min, n));
  const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));
  if (gerak) html.classList.add('gerak');

  /* ---------- Pembuka: kartu dibagikan tertelungkup, lalu dibuka jadi kipas ---------- */
  const tungguFont = document.fonts ? document.fonts.ready : Promise.resolve();
  Promise.race([tungguFont, tunggu(900)]).then(() => {
    if (!html.classList.contains('kipas-tutup')) return;
    requestAnimationFrame(() => {
      html.classList.add('kipas-dibagi');
      html.classList.remove('kipas-tutup');
      setTimeout(() => html.classList.remove('kipas-dibagi'), 2200);
    });
  });

  /* ---------- Tema: Terang → Gelap (kartu kertas) → Hitam (kartu hitam) ---------- */
  // Tanpa pilihan, data-tema tidak dipasang supaya halaman tetap mengikuti sistem
  // (sistem gelap = Gelap). Pilihan disimpan per perangkat; kalau penyimpanan diblokir,
  // pilihan tetap berlaku sampai halaman ditutup.
  const URUT_TEMA = ['terang', 'gelap', 'hitam'];
  const NAMA_TEMA = { terang: 'Terang', gelap: 'Gelap', hitam: 'Hitam' };
  const tombolTema = document.querySelector('[data-tema-tombol]');
  const statusTema = document.querySelector('[data-tema-status]');
  const sistemGelap = window.matchMedia('(prefers-color-scheme: dark)');
  const temaKini = () => html.dataset.tema || (sistemGelap.matches ? 'gelap' : 'terang');
  const temaBerikut = (t) => URUT_TEMA[(URUT_TEMA.indexOf(t) + 1) % URUT_TEMA.length];
  function tampilkanTema() {
    const t = temaKini();
    tombolTema.dataset.tampil = t;
    tombolTema.querySelector('.tema-nama').textContent = NAMA_TEMA[t];
    tombolTema.setAttribute('aria-label', `Tema: ${NAMA_TEMA[t]}. Ganti ke ${NAMA_TEMA[temaBerikut(t)]}`);
  }
  if (tombolTema) {
    tampilkanTema();
    sistemGelap.addEventListener('change', () => { if (!html.dataset.tema) tampilkanTema(); });
    tombolTema.addEventListener('click', () => {
      const t = temaBerikut(temaKini());
      html.classList.add('tanpa-transisi');
      html.dataset.tema = t;
      getComputedStyle(html).color; // terapkan warna baru dulu, baru transisi dinyalakan lagi
      requestAnimationFrame(() => html.classList.remove('tanpa-transisi'));
      try { localStorage.setItem('tema', t); } catch { /* lihat catatan di atas */ }
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.content = t === 'terang' ? '#171514' : '#0E0D0C'; });
      tampilkanTema();
      statusTema.textContent = `Tema ${NAMA_TEMA[t]}`;
    });
  }

  /* ---------- Bilah: tandai bagian yang sedang dibaca ---------- */
  const tautanNav = [...document.querySelectorAll('.nav-utama a')];
  const bagian = ['atas', 'profil', 'layanan', 'sistem', 'stack', 'riwayat', 'kontak']
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  if (adaIO) {
    const ioNav = new IntersectionObserver((entri) => {
      entri.forEach((e) => {
        if (!e.isIntersecting) return;
        tautanNav.forEach((a) => {
          if (a.getAttribute('href') === `#${e.target.id}`) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    bagian.forEach((s) => ioNav.observe(s));
  }

  /* ---------- Kartu dibagikan saat masuk layar, sekali ---------- */
  const bisaMuncul = [...document.querySelectorAll('.bagi > *, .garis-waktu')];
  if (gerak && adaIO) {
    const ioMuncul = new IntersectionObserver((entri) => {
      entri
        .filter((e) => e.isIntersecting)
        .sort((a, b) => (Math.round(a.boundingClientRect.top / 8) - Math.round(b.boundingClientRect.top / 8))
          || (a.boundingClientRect.left - b.boundingClientRect.left))
        .forEach((e, k) => {
          e.target.style.setProperty('--tunda', `${k * 70}ms`);
          e.target.classList.add('tampil');
          ioMuncul.unobserve(e.target);
        });
    // Ambang 0 + margin bawah: kartu yang sangat tinggi (di ponsel bisa >1.000 px) muncul begitu
    // tepinya masuk layar, bukan setelah 12% tingginya terlihat, supaya tidak ada celah kosong.
    }, { threshold: 0, rootMargin: '0px 0px -8% 0px' });
    bisaMuncul.forEach((el) => ioMuncul.observe(el));
  } else {
    bisaMuncul.forEach((el) => el.classList.add('tampil'));
  }

  /* Main sekali saat elemen terlihat ≥45%. */
  function pasangPemutar(el, jalankan, awal) {
    awal();
    const io = new IntersectionObserver((entri) => {
      if (!entri.some((e) => e.isIntersecting && e.intersectionRatio >= 0.45)) return;
      io.disconnect();
      jalankan();
    }, { threshold: [0.45] });
    io.observe(el);
  }

  /* ---------- Ilustrasi alur: elemen [data-l] menyala bergiliran ---------- */
  const TEKS_ALVA = { id: 'Audit pemasok', en: 'Supplier audit', zh: '供应商审核' };
  // Label status lamaran SMKarier, sama dengan yang dilihat pelamar.
  const STATUS_SMK = ['Menunggu', 'Sedang Direview', 'Masuk Shortlist', 'Dijadwalkan Interview', 'Diterima Bekerja'];
  const kait = {
    // ALVA: judul berganti bahasa di tiga langkah pertama, lalu kembali ke Indonesia.
    alva(fig, n) {
      const bhs = n === 1 ? 'en' : n === 2 ? 'zh' : 'id';
      fig.querySelectorAll('[data-bhs]').forEach((b) => b.classList.toggle('aktif', b.dataset.bhs === bhs));
      const judul = fig.querySelector('[data-teks]');
      if (judul.textContent !== TEKS_ALVA[bhs]) {
        judul.textContent = TEKS_ALVA[bhs];
        judul.lang = bhs;
      }
    },
    // SMKarier: papan status berbalik ke status berikutnya di setiap langkah.
    smk(fig, n) {
      const papan = fig.querySelector('[data-status]');
      const teks = STATUS_SMK[Math.min(n, STATUS_SMK.length - 1)];
      if (papan.textContent === teks) return;
      papan.textContent = teks;
      // berakhir di transform dari CSS, supaya cap status akhir yang miring tidak meloncat
      const akhir = getComputedStyle(papan).transform;
      if (n > 0) papan.animate([{ transform: 'perspective(320px) rotateX(-90deg)' }, { transform: akhir }], { duration: 460, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    },
  };
  function setLangkah(fig, n) {
    fig.dataset.langkah = String(n);
    fig.querySelectorAll('[data-l]').forEach((el) => {
      const l = Number(el.dataset.l);
      el.classList.toggle('nyala', l <= n);
      el.classList.toggle('berikut', l === n + 1);
    });
    if (kait[fig.dataset.alur]) kait[fig.dataset.alur](fig, n);
  }
  if (gerak && adaIO) {
    document.querySelectorAll('[data-alur]').forEach((fig) => {
      const maks = Number(fig.dataset.maks);
      const jeda = Number(fig.dataset.jeda || 620);
      pasangPemutar(fig, async () => {
        await tunggu(250);
        for (let n = 1; n <= maks; n++) {
          setLangkah(fig, n);
          await tunggu(jeda);
        }
      }, () => setLangkah(fig, 0));
    });
  }

  /* ---------- Papan "AI di cara kerja": satu kartu tugas melewati empat kolom ---------- */
  const papan = document.querySelector('[data-papan-cara]');
  if (papan && gerak && adaIO) {
    const kt = papan.querySelector('[data-kartu-tugas]');
    const slot = [...papan.querySelectorAll('.cara-slot')];
    const kolom = [...papan.querySelectorAll('.cara-kolom > li')];
    const tanda = [...kt.querySelectorAll('[data-l]')];
    let keadaan = 'awal';
    const mendatar = () => getComputedStyle(slot[0]).display !== 'none';
    const geser = (i) => {
      const asal = slot[3].getBoundingClientRect();
      const ke = slot[i].getBoundingClientRect();
      return `translate(${Math.round(ke.left - asal.left)}px, ${Math.round(ke.top - asal.top)}px)`;
    };
    const setTugas = (n) => tanda.forEach((el) => {
      const l = Number(el.dataset.l);
      el.classList.toggle('nyala', l <= n);
      el.classList.toggle('berikut', l === n + 1);
    });
    pasangPemutar(papan, async () => {
      keadaan = 'jalan';
      const jalur = mendatar();
      for (let i = 0; i < 4; i++) {
        if (jalur && i > 0) {
          const anim = kt.animate(
            [{ transform: geser(i - 1) }, { transform: geser(i) }],
            { duration: 700, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'forwards' },
          );
          await anim.finished;
          kt.style.transform = geser(i);
          anim.cancel();
        }
        kolom.forEach((k, j) => k.classList.toggle('di-sini', j === i));
        await tunggu(240);
        setTugas(i + 1);
        await tunggu(640);
      }
      kt.style.transform = '';
      kolom.forEach((k) => k.classList.remove('di-sini'));
      keadaan = 'selesai';
    }, () => {
      setTugas(0);
      if (mendatar()) kt.style.transform = geser(0);
    });
    window.addEventListener('resize', () => {
      if (keadaan === 'awal') kt.style.transform = mendatar() ? geser(0) : '';
    });
  }

  /* ---------- Tumpukan kartu 01–04: kartu yang tertutup sedikit mengecil dan meredup ---------- */
  const modeTumpuk = window.matchMedia('(min-width: 900px) and (min-height: 680px)');
  const itemTumpuk = [...document.querySelectorAll('.tumpuk')];
  const kartuTumpuk = itemTumpuk.map((li) => li.querySelector('.kartu-besar'));
  function perbaruiTumpukan() {
    if (!gerak) return;
    if (!modeTumpuk.matches) {
      kartuTumpuk.forEach((k) => k.style.removeProperty('--tutup'));
      return;
    }
    for (let i = 0; i < itemTumpuk.length - 1; i++) {
      const atas = itemTumpuk[i].getBoundingClientRect().top;
      const tinggi = kartuTumpuk[i].offsetHeight;
      const berikut = itemTumpuk[i + 1].getBoundingClientRect().top;
      const p = batas((atas + tinggi - berikut) / Math.max(1, tinggi - 34), 0, 1);
      kartuTumpuk[i].style.setProperty('--tutup', p.toFixed(3));
    }
  }

  /* ---------- Kartu 05–11: dibalik untuk membaca detail ---------- */
  // Di ponsel tinggi kartu berubah saat dibalik (lihat styles.css), jadi kepala kartu digulir kembali ke layar.
  const balikLebar = window.matchMedia('(min-width: 720px)');
  document.querySelectorAll('[data-balik]').forEach((kartu) => {
    const depan = kartu.querySelector('.sisi--depan');
    const belakang = kartu.querySelector('.sisi--belakang');
    const buka = depan.querySelector('.tombol-balik');
    const tutup = belakang.querySelector('.tombol-balik');
    belakang.tabIndex = -1;
    const atur = (terbalik, fokus) => {
      kartu.classList.toggle('terbalik', terbalik);
      buka.setAttribute('aria-expanded', String(terbalik));
      depan.inert = terbalik;
      belakang.inert = !terbalik;
      buka.disabled = terbalik;
      tutup.disabled = !terbalik;
      if (!fokus) return;
      if (!balikLebar.matches) {
        const tinggiBilah = document.querySelector('.bilah')?.offsetHeight || 0;
        const atas = kartu.getBoundingClientRect().top;
        if (atas < tinggiBilah) window.scrollTo({ top: window.scrollY + atas - tinggiBilah - 12, behavior: gerak ? 'smooth' : 'auto' });
      }
      (terbalik ? belakang : buka).focus({ preventScroll: true });
    };
    atur(false, false);
    buka.addEventListener('click', () => atur(true, true));
    tutup.addEventListener('click', () => atur(false, true));
    belakang.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      atur(false, true);
    });
  });

  /* ---------- Stack: pilih teknologi, kartu sistem yang memakainya terbuka ---------- */
  const NAMA = {
    '01': 'CTR', '02': 'TJSL', '03': 'LIQUID IP', '04': 'Neraca Sampah', '05': 'SISDA ON 2.0',
    '06': 'e-PPID', '07': 'ALVA', '08': 'Laundry', '09': 'Tiket Kapal', '10': 'Articoleder',
    '11': 'Level Four', '12': 'SMKarier',
  };
  // Urutan eksplisit: kunci objek seperti '10' diurutkan JS sebelum '01'.
  const URUT = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
  const sebut = (nomor) => {
    const n = URUT.filter((x) => nomor.includes(x)).map((x) => NAMA[x]);
    if (n.length < 3) return n.join(' dan ');
    return `${n.slice(0, -1).join(', ')}, dan ${n[n.length - 1]}`;
  };
  const chips = [...document.querySelectorAll('.chip[data-tek]')];
  const kartuMini = [...document.querySelectorAll('.papan-mini li')];
  const hasil = document.querySelector('[data-stack-hasil]');
  function pilihTek(chip) {
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
    kartuMini.forEach((li, j) => li.style.setProperty('--j', j));
    if (!chip) {
      kartuMini.forEach((li) => li.classList.remove('tutup'));
      hasil.textContent = 'Pilih satu teknologi untuk melihat sistem mana yang memakainya.';
      return;
    }
    const pakai = chip.dataset.sistem.split(' ');
    kartuMini.forEach((li) => li.classList.toggle('tutup', !pakai.includes(li.dataset.no)));
    const sisa = URUT.filter((n) => !pakai.includes(n));
    let kalimat;
    if (!sisa.length) kalimat = 'dipakai di kedua belas sistem.';
    else if (pakai.length >= 7) kalimat = `dipakai di ${pakai.length} dari 12 sistem, semua kecuali ${sebut(sisa)}.`;
    else kalimat = `dipakai di ${pakai.length} dari 12 sistem: ${sebut(pakai)}.`;
    const b = document.createElement('b');
    b.textContent = chip.dataset.tek;
    hasil.replaceChildren(b, ` ${kalimat}`);
  }
  chips.forEach((c) => {
    c.disabled = false;
    c.setAttribute('aria-pressed', 'false');
    c.addEventListener('click', () => pilihTek(c.getAttribute('aria-pressed') === 'true' ? null : c));
  });
  const tekAwal = chips.find((c) => c.dataset.tek === 'Laravel');
  if (tekAwal) pilihTek(tekAwal);

  /* ---------- Kartu nama: berbalik sekali ke sisi kontak ---------- */
  const kn = document.querySelector('[data-kartu-nama]');
  if (kn) {
    const depan = kn.querySelector('.kn-depan');
    const belakang = kn.querySelector('.kn-belakang');
    const tombol = kn.querySelector('[data-balik-nama]');
    const atur = (sisiBelakang) => {
      kn.classList.toggle('terbalik', sisiBelakang);
      depan.inert = sisiBelakang;
      belakang.inert = !sisiBelakang;
      tombol.textContent = sisiBelakang ? 'Lihat sisi depan' : 'Lihat kontak di balik kartu';
    };
    tombol.addEventListener('click', () => atur(!kn.classList.contains('terbalik')));
    if (gerak && adaIO) {
      atur(false);
      const io = new IntersectionObserver((entri) => {
        if (!entri.some((e) => e.isIntersecting)) return;
        io.disconnect();
        setTimeout(() => atur(true), 450);
      }, { threshold: 0.6 });
      io.observe(kn);
    } else {
      atur(true);
    }
  }

  /* ---------- Salin email ---------- */
  const tombolSalin = document.querySelector('[data-salin]');
  const teksSalin = document.querySelector('[data-salin-teks]');
  const statusSalin = document.querySelector('[data-salin-status]');
  let jedaSalin;
  tombolSalin?.addEventListener('click', async () => {
    let pesan;
    try {
      await navigator.clipboard.writeText(tombolSalin.dataset.salin);
      pesan = 'Email disalin';
    } catch {
      pesan = 'Gagal menyalin, salin manual';
    }
    teksSalin.textContent = pesan;
    statusSalin.textContent = pesan;
    clearTimeout(jedaSalin);
    jedaSalin = setTimeout(() => { teksSalin.textContent = 'Salin email'; statusSalin.textContent = ''; }, 2200);
  });

  /* ---------- Gulir: roda mouse diinterpolasi (hanya pointer halus + gerak diizinkan) ---------- */
  const halus = gerak && pointerHalus;
  const bilah = document.querySelector('.bilah');
  let sasaran = window.scrollY;
  let kini = window.scrollY;
  let jalan = false;
  const maksY = () => html.scrollHeight - window.innerHeight;
  function putar() {
    kini += (sasaran - kini) * 0.09;
    if (Math.abs(sasaran - kini) < 0.5) { kini = sasaran; jalan = false; }
    window.scrollTo(0, kini);
    if (jalan) requestAnimationFrame(putar);
  }
  function mulai() {
    if (jalan) return;
    jalan = true;
    requestAnimationFrame(putar);
  }
  if (halus) {
    window.addEventListener('wheel', (e) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      let d = e.deltaY;
      if (e.deltaMode === 1) d *= 16;
      else if (e.deltaMode === 2) d *= window.innerHeight;
      if (!jalan) kini = window.scrollY;
      sasaran = batas(sasaran + d, 0, maksY());
      mulai();
    }, { passive: false });
  }
  window.addEventListener('scroll', () => {
    // Keyboard, scrollbar, atau sentuhan menggeser halaman di luar loop: ikuti posisinya.
    if (!jalan || Math.abs(window.scrollY - kini) > 3) {
      jalan = false;
      sasaran = kini = window.scrollY;
    }
  }, { passive: true });

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href').slice(1);
    const tujuan = id && document.getElementById(id);
    if (!tujuan) return;
    e.preventDefault();
    const y = (id === 'atas' || id === 'isi')
      ? 0
      : tujuan.getBoundingClientRect().top + window.scrollY - (bilah ? bilah.offsetHeight : 0) - 16;
    if (halus) {
      if (!jalan) kini = window.scrollY;
      sasaran = batas(y, 0, maksY());
      mulai();
    } else {
      window.scrollTo({ top: y, behavior: gerak ? 'smooth' : 'auto' });
    }
    history.replaceState(null, '', `#${id}`);
    if (!tujuan.hasAttribute('tabindex')) tujuan.setAttribute('tabindex', '-1');
    tujuan.focus({ preventScroll: true });
  });

  /* ---------- Satu loop rAF untuk efek yang terikat posisi gulir ---------- */
  let antre = false;
  function jadwal() {
    if (antre) return;
    antre = true;
    requestAnimationFrame(() => { antre = false; perbaruiTumpukan(); });
  }
  window.addEventListener('scroll', jadwal, { passive: true });
  window.addEventListener('resize', jadwal);
  jadwal();
})();

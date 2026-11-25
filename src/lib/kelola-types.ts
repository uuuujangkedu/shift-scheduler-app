export type Pengguna = {
  id: string;
  username: string;
  nama: string;
  peran: 'admin' | 'supervisor' | 'karyawan';
  ikut_rotasi: boolean;
  aktif: boolean;
};

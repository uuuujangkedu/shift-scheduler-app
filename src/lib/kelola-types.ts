export type SubPeran = 'security' | 'planner' | 'admin';

export type Pengguna = {
  id: string;
  username: string;
  nama: string;
  peran: 'admin' | 'supervisor' | 'karyawan';
  sub_peran: SubPeran | null;
  ikut_rotasi: boolean;
  aktif: boolean;
};

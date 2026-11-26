export type SubPeran = string;

export type Pengguna = {
  id: string;
  username: string;
  nama: string;
  peran: string;
  sub_peran: SubPeran | null;
  ikut_rotasi: boolean;
  aktif: boolean;
};

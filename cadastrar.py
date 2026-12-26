"""Cadastra um produto em data/produtos.json. Uso: python cadastrar.py"""
import json
from pathlib import Path

ARQUIVO = Path(__file__).parent / "data" / "produtos.json"
PARA = ["esposa", "marido", "filho", "mae", "pai", "amigo"]
GOSTOS = ["cozinha", "tecnologia", "beleza", "jogos", "casa", "esporte"]
OCASIOES = ["natal", "aniversario", "namorados", "maes", "pais", "criancas"]


def escolher(titulo, opcoes):
    while True:
        texto = input(f"{titulo} ({', '.join(opcoes)}), separe por vírgula: ")
        itens = [i.strip().lower() for i in texto.split(",") if i.strip()]
        if itens and all(i in opcoes for i in itens):
            return itens
        print("Use apenas as opções da lista.")


def ler_preco():
    while True:
        try:
            preco = float(input("Preço (ex: 49,90): ").replace(",", "."))
            if preco > 0:
                return preco
        except ValueError:
            pass
        print("Preço inválido.")


def main():
    produtos = json.loads(ARQUIVO.read_text(encoding="utf-8"))
    nome = ""
    while not nome:
        nome = input("Nome do produto: ").strip()
    link = ""
    while not link.startswith("https://"):
        link = input("Link de afiliado (https://...): ").strip()
    produtos.append({
        "nome": nome,
        "preco": ler_preco(),
        "link": link,
        "imagem": input("Imagem (ex: assets/imagens/cafe.jpg ou Enter): ").strip(),
        "para": escolher("Para quem", PARA),
        "gostos": escolher("Gostos", GOSTOS),
        "ocasioes": escolher("Ocasiões", OCASIOES),
    })
    ARQUIVO.write_text(json.dumps(produtos, ensure_ascii=False, indent=2), encoding="utf-8")
    print("Produto cadastrado!")


if __name__ == "__main__":
    main()

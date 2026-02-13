from __future__ import annotations

from pathlib import Path

import matplotlib.pyplot as plt
import pandas as pd
import seaborn as sns


def load_data(csv_path: Path) -> pd.DataFrame:
    df = pd.read_csv(csv_path, parse_dates=["date"])
    return df


def enrich_data(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df["revenue"] = df["units"] * df["price"]
    return df


def summarize(df: pd.DataFrame) -> dict[str, pd.DataFrame]:
    by_region = (
        df.groupby("region", as_index=False)
        .agg(units_total=("units", "sum"), revenue_total=("revenue", "sum"))
        .sort_values("revenue_total", ascending=False)
    )

    by_product = (
        df.groupby("product", as_index=False)
        .agg(units_total=("units", "sum"), revenue_total=("revenue", "sum"))
        .sort_values("revenue_total", ascending=False)
    )

    corr = df[["units", "price", "marketing_spend", "revenue"]].corr(numeric_only=True)

    return {
        "by_region": by_region,
        "by_product": by_product,
        "correlations": corr,
    }


def plot_revenue_by_region(by_region: pd.DataFrame, output_path: Path) -> None:
    sns.set_theme(style="whitegrid")
    plt.figure(figsize=(8, 5))
    sns.barplot(data=by_region, x="region", y="revenue_total", color="#4C72B0")
    plt.title("Revenue by Region")
    plt.xlabel("Region")
    plt.ylabel("Revenue")
    plt.tight_layout()
    plt.savefig(output_path, dpi=150)
    plt.close()


def main() -> None:
    base_dir = Path(__file__).resolve().parents[1]
    data_path = base_dir / "data" / "sample_sales.csv"
    output_dir = base_dir / "outputs"
    output_dir.mkdir(exist_ok=True)

    df = enrich_data(load_data(data_path))
    summaries = summarize(df)

    summaries["by_region"].to_csv(output_dir / "summary_by_region.csv", index=False)
    summaries["by_product"].to_csv(output_dir / "summary_by_product.csv", index=False)
    summaries["correlations"].to_csv(output_dir / "correlations.csv")

    plot_revenue_by_region(summaries["by_region"], output_dir / "revenue_by_region.png")

    print("Analysis complete. Outputs saved to:", output_dir)


if __name__ == "__main__":
    main()

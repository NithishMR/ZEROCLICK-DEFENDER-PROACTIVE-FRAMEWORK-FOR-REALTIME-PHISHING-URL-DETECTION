import csv

input_file = "top-1m.csv"
output_file = "domains_array.py"

with open(input_file, newline="", encoding="utf-8") as f:
    reader = csv.reader(f)
    domains = [row[1] for row in reader]

with open(output_file, "w", encoding="utf-8") as f:
    f.write("arr = [\n")
    for domain in domains:
        f.write(f'    "{domain}",\n')
    f.write("]\n")

print(f"Written {len(domains)} domains to {output_file}")

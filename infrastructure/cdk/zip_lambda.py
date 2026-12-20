import zipfile, os, sys
asset_dir = r'D:\TRIPMATE\infrastructure\cdk\cdk.out\asset.c90e39af0d3ff3322716e5f1631edbda995729cde1fc0b7eb553971f96013d4e'
zip_path = r'D:\TRIPMATE\infrastructure\cdk\cdk.out\lambda-asset.zip'
exclude_dirs = {'.pytest_cache', '__pycache__', '.venv', 'tests', 'bin', 'scripts'}
exclude_files = {'uvicorn.err.log', 'uvicorn.out.log', 'last_chat.json', 'ollama_direct.json', 'plans_live.txt', 'plans_raw.txt', 'ollama_direct.json'}
count = 0
errors = []
try:
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for root, dirs, files in os.walk(asset_dir):
            dirs[:] = [d for d in dirs if d not in exclude_dirs and not d.endswith('.dist-info')]
            for file in files:
                if file.endswith('.pyc') or file in exclude_files:
                    continue
                full_path = os.path.join(root, file)
                arcname = os.path.relpath(full_path, asset_dir)
                try:
                    zf.write(full_path, arcname)
                    count += 1
                except Exception as e:
                    errors.append(f'{arcname}: {e}')
    size_mb = os.path.getsize(zip_path) / (1024*1024)
    print(f'Zipped {count} files, {size_mb:.2f} MB')
    if errors:
        print(f'Errors: {errors[:3]}')
except Exception as e:
    print(f'Fatal: {e}')

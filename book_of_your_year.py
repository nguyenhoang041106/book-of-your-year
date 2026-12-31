"""Book of your year. Open this file in Thonny and press F5. A page opens in the browser."""
import os
import sys

if sys.version_info < (3, 10):
    sys.exit("Book of your year needs Python 3.10 or newer. Thonny 4 brings it along.")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from book.main import main

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
